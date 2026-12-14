// Android's web view has no `speechSynthesis`, so the page cannot speak there on its own. This gives
// it one, built on the device's own text-to-speech engine through the native plugin, so that
// `speak.ts` and the voice pickers work the same on every device. Only voices that are installed
// on the device are offered (PRINCIPLES.md I1: nothing needs the internet to speak).

/** What the Android plugin offers for speech. Matches `RuggedNativePlugin.java`. */
export interface SpeechShell {
  ttsVoices: () => Promise<{ voices: Array<{ id: string; name: string; lang: string; isDefault: boolean }> }>;
  /** Says the words, and answers when they have been said (ok) or were cut off or could not be said (not ok). */
  ttsSpeak: (options: { text: string; voice?: string | undefined; lang?: string | undefined; rate: number; pitch: number; volume: number }) => Promise<{ ok: boolean }>;
  ttsCancel: () => Promise<void>;
}

type Listener = (event: { type: string; error?: string | undefined }) => void;

class AndroidUtterance {
  text: string;
  lang = '';
  voice: AndroidVoice | null = null;
  rate = 1;
  pitch = 1;
  volume = 1;
  onstart: Listener | null = null;
  onend: Listener | null = null;
  onerror: Listener | null = null;
  onboundary: Listener | null = null;
  onpause: Listener | null = null;
  onresume: Listener | null = null;
  onmark: Listener | null = null;

  constructor(text = '') {
    this.text = String(text);
  }
}

interface AndroidVoice {
  voiceURI: string;
  name: string;
  lang: string;
  localService: true;
  default: boolean;
}

/** The longest the voice list is asked about again while the device's speech engine is still starting. */
const VOICE_RETRIES = 20;

/**
 * Gives `window` a `speechSynthesis` and a `SpeechSynthesisUtterance` made from the plugin. Does
 * nothing where the web view already has them.
 */
export function installAndroidSpeech(shell: SpeechShell, target: Window = window): void {
  if ('speechSynthesis' in target) return;

  let voices: AndroidVoice[] = [];
  const listeners = new Set<() => void>();
  const queue: AndroidUtterance[] = [];
  let current: AndroidUtterance | null = null;
  // Said when something is cut off, so the answer from the engine for it is ignored.
  let generation = 0;

  const fire = (listener: Listener | null, type: string, error?: string): void => {
    try {
      listener?.({ type, error });
    } catch {
      // A page handler that throws must not stop the next thing being said.
    }
  };

  const next = (): void => {
    if (current || queue.length === 0) return;
    const utterance = queue.shift()!;
    current = utterance;
    const mine = generation;
    fire(utterance.onstart, 'start');
    const finish = (error?: string): void => {
      if (mine !== generation || current !== utterance) return;
      current = null;
      if (error) fire(utterance.onerror, 'error', error);
      else fire(utterance.onend, 'end');
      next();
    };
    shell
      .ttsSpeak({ text: utterance.text, voice: utterance.voice?.voiceURI, lang: utterance.lang || utterance.voice?.lang, rate: utterance.rate, pitch: utterance.pitch, volume: utterance.volume })
      .then(
        (result) => finish(result.ok ? undefined : 'synthesis-failed'),
        () => finish('synthesis-failed'),
      );
  };

  const synth = {
    get speaking(): boolean {
      return current !== null;
    },
    get pending(): boolean {
      return queue.length > 0;
    },
    paused: false,
    getVoices: (): AndroidVoice[] => voices,
    speak: (utterance: AndroidUtterance): void => {
      queue.push(utterance);
      next();
    },
    cancel: (): void => {
      generation += 1;
      const cut = current;
      current = null;
      queue.length = 0;
      void shell.ttsCancel().catch(() => undefined);
      if (cut) fire(cut.onerror, 'error', 'canceled');
    },
    pause: (): void => undefined,
    resume: (): void => undefined,
    addEventListener: (type: string, listener: () => void): void => {
      if (type === 'voiceschanged') listeners.add(listener);
    },
    removeEventListener: (type: string, listener: () => void): void => {
      if (type === 'voiceschanged') listeners.delete(listener);
    },
  };

  Object.defineProperty(target, 'speechSynthesis', { value: synth, configurable: true });
  Object.defineProperty(target, 'SpeechSynthesisUtterance', { value: AndroidUtterance, configurable: true, writable: true });

  const refresh = async (triesLeft: number): Promise<void> => {
    let found: AndroidVoice[] = [];
    try {
      found = (await shell.ttsVoices()).voices.map((voice) => ({ voiceURI: voice.id, name: voice.name, lang: voice.lang, localService: true as const, default: voice.isDefault }));
    } catch {
      // No speech engine: the page says there are no voices.
    }
    if (found.length > 0 || voices.length > 0) {
      voices = found;
      listeners.forEach((listener) => listener());
    }
    if (found.length === 0 && triesLeft > 0) setTimeout(() => void refresh(triesLeft - 1), 500);
  };
  void refresh(VOICE_RETRIES);
}
