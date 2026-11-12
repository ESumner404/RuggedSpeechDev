package dev.ruggedspeech.app;

import android.app.ActivityManager;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.database.Cursor;
import android.net.Uri;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.OpenableColumns;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.HapticFeedbackConstants;
import android.view.accessibility.AccessibilityManager;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * The few things the page cannot do for itself inside an Android app: show the system's "save to"
 * and "open from" screens (so a file goes where the adult chooses), show the print screen, report
 * the app's version, say which of the device's accessibility settings are on, and give a short
 * buzz, and speak: Android's web view has no speech of its own, so the page's speech is given the
 * device's text-to-speech engine, with only the voices already installed. The page never sees a file path. Nothing here uses the network. Mirrors `NativeShell` in
 * src/renderer/platform/nativeBridge.ts for the parts Android has; the link to a watch or a
 * television, the Music library, movies, school packs and opening other apps are not offered here,
 * and the page hides them (see `capabilities`).
 */
@CapacitorPlugin(name = "RuggedNative")
public class RuggedNativePlugin extends Plugin {
    /**
     * The largest file the app will read. A file crosses into the page as one piece of text, and the
     * web view cannot take much more than this at once.
     */
    private static final long MAX_BYTES = 150L * 1000 * 1000;
    private static final Pattern EXTENSION = Pattern.compile("^[A-Za-z0-9]{1,12}$");

    // Speech: the device's own text-to-speech engine, standing in for the web view's missing speechSynthesis.

    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean ttsFailed = false;
    private final List<PluginCall> waitingForTts = new ArrayList<>();
    private final Map<String, PluginCall> speaking = new HashMap<>();
    private int utteranceCount = 0;

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            synchronized (waitingForTts) {
                ttsReady = status == TextToSpeech.SUCCESS;
                ttsFailed = !ttsReady;
                List<PluginCall> waiting = new ArrayList<>(waitingForTts);
                waitingForTts.clear();
                for (PluginCall call : waiting) resolveVoices(call);
            }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String utteranceId) {}

            @Override
            public void onDone(String utteranceId) {
                finishSpeaking(utteranceId, true);
            }

            @Override
            public void onError(String utteranceId) {
                finishSpeaking(utteranceId, false);
            }

            @Override
            public void onStop(String utteranceId, boolean interrupted) {
                finishSpeaking(utteranceId, false);
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
    }

    private void finishSpeaking(String utteranceId, boolean done) {
        PluginCall call;
        synchronized (speaking) {
            call = speaking.remove(utteranceId);
        }
        if (call == null) return;
        JSObject result = new JSObject();
        result.put("ok", done);
        call.resolve(result);
    }

    @PluginMethod
    public void ttsVoices(PluginCall call) {
        synchronized (waitingForTts) {
            if (!ttsReady && !ttsFailed) {
                getBridge().saveCall(call);
                waitingForTts.add(call);
                return;
            }
        }
        resolveVoices(call);
    }

    /** The voices already on the device. A voice that still has to be downloaded, or that needs the internet, is left out. */
    private void resolveVoices(PluginCall call) {
        JSArray list = new JSArray();
        if (ttsReady) {
            try {
                Set<Voice> all = tts.getVoices();
                Voice fallback = tts.getDefaultVoice();
                List<Voice> usable = new ArrayList<>();
                if (all != null) {
                    for (Voice voice : all) {
                        if (voice.isNetworkConnectionRequired()) continue;
                        if (voice.getFeatures() != null && voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                        usable.add(voice);
                    }
                }
                usable.sort((a, b) -> a.getName().compareTo(b.getName()));
                Map<String, Integer> perLanguage = new HashMap<>();
                for (Voice voice : usable) {
                    String language = voice.getLocale().getDisplayName(Locale.ENGLISH);
                    int count = perLanguage.merge(language, 1, Integer::sum);
                    JSObject entry = new JSObject();
                    entry.put("id", voice.getName());
                    entry.put("name", count == 1 ? language : language + " (voice " + count + ")");
                    entry.put("lang", voice.getLocale().toLanguageTag());
                    entry.put("isDefault", fallback != null && fallback.getName().equals(voice.getName()));
                    list.put(entry);
                }
            } catch (Exception ignored) {
                // No voices is a state the page already handles.
            }
        }
        JSObject result = new JSObject();
        result.put("voices", list);
        call.resolve(result);
    }

    @PluginMethod
    public void ttsSpeak(PluginCall call) {
        String text = call.getString("text");
        if (!ttsReady || text == null || text.isEmpty()) {
            fail(call);
            return;
        }
        int longest = TextToSpeech.getMaxSpeechInputLength();
        if (text.length() > longest) text = text.substring(0, longest);
        try {
            String voiceName = call.getString("voice");
            boolean chosen = false;
            if (voiceName != null) {
                for (Voice voice : tts.getVoices()) {
                    if (voice.getName().equals(voiceName)) {
                        tts.setVoice(voice);
                        chosen = true;
                        break;
                    }
                }
            }
            String lang = call.getString("lang");
            if (!chosen && lang != null && !lang.isEmpty()) tts.setLanguage(Locale.forLanguageTag(lang));
            tts.setSpeechRate(clamp(call.getFloat("rate", 1f), 0.1f, 4f));
            tts.setPitch(clamp(call.getFloat("pitch", 1f), 0.1f, 2f));
            Bundle params = new Bundle();
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, clamp(call.getFloat("volume", 1f), 0f, 1f));
            String id = "u" + (++utteranceCount);
            getBridge().saveCall(call);
            synchronized (speaking) {
                speaking.put(id, call);
            }
            // Each thing said ends whatever was being said before it, as the page expects.
            if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, id) != TextToSpeech.SUCCESS) finishSpeaking(id, false);
        } catch (Exception e) {
            fail(call);
        }
    }

    @PluginMethod
    public void ttsCancel(PluginCall call) {
        if (ttsReady) tts.stop();
        call.resolve();
    }

    private static float clamp(Float value, float low, float high) {
        float v = value == null ? 1f : value;
        return Math.max(low, Math.min(high, v));
    }

    @PluginMethod
    public void info(PluginCall call) {
        String version = "0.0.0";
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            if (info.versionName != null) version = info.versionName;
        } catch (Exception ignored) {
            // The version is only a label.
        }
        JSObject result = new JSObject();
        result.put("version", version);
        call.resolve(result);
    }

    // Save: the system's "save to" screen, where the adult picks the folder.

    @PluginMethod
    public void saveFile(PluginCall call) {
        String data = call.getString("data");
        if (data == null || data.length() > MAX_BYTES) {
            fail(call);
            return;
        }
        String name = safeFileName(call.getString("name"), "rugged-speech.txt");
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mimeFor(name));
        intent.putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(call, intent, "saveResult");
        } catch (Exception e) {
            fail(call);
        }
    }

    @ActivityCallback
    private void saveResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        String data = call.getString("data");
        if (uri == null || data == null) {
            fail(call);
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) {
                fail(call);
                return;
            }
            out.write(data.getBytes(StandardCharsets.UTF_8));
            out.flush();
            ok(call, null);
        } catch (Exception e) {
            fail(call);
        }
    }

    // Open: the system's "open from" screen. The chosen file is read once, and nothing stays open.

    @PluginMethod
    public void openFile(PluginCall call) {
        JSArray raw = call.getArray("extensions");
        boolean any = false;
        try {
            for (int i = 0; raw != null && i < raw.length(); i++) {
                if (EXTENSION.matcher(raw.getString(i)).matches()) any = true;
            }
        } catch (Exception ignored) {
            any = false;
        }
        if (!any) {
            fail(call);
            return;
        }
        // Backups and shared pages have their own file types, which the system does not know, so any
        // file may be chosen and the extension is checked after.
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        try {
            startActivityForResult(call, intent, "openResult");
        } catch (Exception e) {
            fail(call);
        }
    }

    @ActivityCallback
    private void openResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        if (uri == null) {
            fail(call);
            return;
        }
        try {
            Set<String> allowed = new HashSet<>();
            JSArray raw = call.getArray("extensions");
            for (int i = 0; raw != null && i < raw.length(); i++) {
                String extension = raw.getString(i);
                if (EXTENSION.matcher(extension).matches()) allowed.add(extension.toLowerCase(Locale.ROOT));
            }
            ContentResolver resolver = getContext().getContentResolver();
            String name = null;
            long size = -1;
            try (Cursor cursor = resolver.query(uri, new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) {
                    name = cursor.getString(0);
                    if (!cursor.isNull(1)) size = cursor.getLong(1);
                }
            }
            int dot = name == null ? -1 : name.lastIndexOf('.');
            String extension = dot < 0 ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
            if (!allowed.contains(extension) || size > MAX_BYTES) {
                fail(call);
                return;
            }
            try (InputStream in = resolver.openInputStream(uri)) {
                if (in == null) {
                    fail(call);
                    return;
                }
                ByteArrayOutputStream buffer = new ByteArrayOutputStream(size > 0 ? (int) size : 8192);
                byte[] chunk = new byte[64 * 1024];
                long total = 0;
                int read;
                while ((read = in.read(chunk)) != -1) {
                    total += read;
                    if (total > MAX_BYTES) {
                        fail(call);
                        return;
                    }
                    buffer.write(chunk, 0, read);
                }
                JSObject extra = new JSObject();
                extra.put("data", new String(buffer.toByteArray(), StandardCharsets.UTF_8));
                ok(call, extra);
            }
        } catch (Exception | OutOfMemoryError e) {
            fail(call);
        }
    }

    // Print: the system's print screen, which also saves a PDF.

    @PluginMethod
    public void printPage(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintManager printManager = (PrintManager) getContext().getSystemService(Context.PRINT_SERVICE);
                if (printManager != null) {
                    printManager.print("Rugged Speech", webView.createPrintDocumentAdapter("Rugged Speech"), new PrintAttributes.Builder().build());
                }
            } catch (Exception ignored) {
                // Nothing to print with; the page carries on.
            }
            call.resolve();
        });
    }

    // The device's own accessibility settings, which the page follows when an adult has asked it to.

    @PluginMethod
    public void accessibility(PluginCall call) {
        Context context = getContext();
        JSObject result = new JSObject();
        AccessibilityManager manager = (AccessibilityManager) context.getSystemService(Context.ACCESSIBILITY_SERVICE);
        boolean talkBack = manager != null && manager.isEnabled() && manager.isTouchExplorationEnabled();
        boolean switchAccess = false;
        if (manager != null && manager.isEnabled()) {
            List<android.accessibilityservice.AccessibilityServiceInfo> services =
                manager.getEnabledAccessibilityServiceList(android.accessibilityservice.AccessibilityServiceInfo.FEEDBACK_ALL_MASK);
            for (android.accessibilityservice.AccessibilityServiceInfo service : services) {
                String id = service.getId() == null ? "" : service.getId().toLowerCase(Locale.ROOT);
                if (id.contains("switchaccess") || id.contains("switch_access")) switchAccess = true;
            }
        }
        // "Remove animations" sets the animation scale to nothing.
        boolean reduceMotion = Settings.Global.getFloat(context.getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f;
        boolean highContrast = Settings.Secure.getInt(context.getContentResolver(), "high_text_contrast_enabled", 0) == 1;
        Configuration configuration = context.getResources().getConfiguration();
        boolean bold = android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S && configuration.fontWeightAdjustment > 0;
        ActivityManager activityManager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        // Screen pinning is the nearest thing Android has to Guided Access.
        boolean pinned = activityManager != null && activityManager.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
        result.put("reduceMotion", reduceMotion);
        result.put("increaseContrast", highContrast);
        result.put("boldText", bold);
        result.put("textScale", Math.max(1.0, Math.min(2.0, configuration.fontScale)));
        result.put("voiceOver", talkBack);
        result.put("switchControl", switchAccess);
        result.put("guidedAccess", pinned);
        call.resolve(result);
    }

    // A short buzz, which follows the device's own touch feedback setting.

    @PluginMethod
    public void haptic(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                getBridge().getWebView().performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            } catch (Exception ignored) {
                // No buzz is fine.
            }
            call.resolve();
        });
    }

    private static void ok(PluginCall call, JSObject extra) {
        JSObject result = extra == null ? new JSObject() : extra;
        result.put("ok", true);
        call.resolve(result);
    }

    private static void fail(PluginCall call) {
        JSObject result = new JSObject();
        result.put("ok", false);
        call.resolve(result);
    }

    /** A file name with no folder in it and nothing the system would treat as special. */
    static String safeFileName(String raw, String fallback) {
        if (raw == null) return fallback;
        String cleaned = raw.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        while (cleaned.startsWith(".")) cleaned = cleaned.substring(1);
        if (cleaned.length() > 100) cleaned = cleaned.substring(0, 100);
        return cleaned.isEmpty() ? fallback : cleaned;
    }

    private static String mimeFor(String name) {
        int dot = name.lastIndexOf('.');
        String extension = dot < 0 ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
        String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
        return mime == null ? "application/octet-stream" : mime;
    }
}
