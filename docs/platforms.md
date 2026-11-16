# Platforms

Rugged Speech is one app on several kinds of device. This page says how that is built, what is done, and what each next device needs.

## How it is built

The whole app is one web page (Preact, TypeScript) in `src/renderer`. It never touches the computer directly. Everything it needs from the device goes through one small bridge, `window.myWords`, which has four groups of things: save and open a file, print, fullscreen, and start with the device.

Each kind of device wraps that same page in a small native **shell** that provides the bridge:

| Shell | Used for | Where it lives |
| --- | --- | --- |
| Electron | Windows, macOS | `src/main`, `src/preload` |
| Capacitor (native app around a web view) | iPhone, iPad; then Android and Fire OS | `ios/`, `capacitor.config.ts`, `src/renderer/platform` |

So a feature is written once, in the page, and arrives on every device that has a shell. A device that cannot do something says so in `capabilities` (for example, a phone has no fullscreen switch), and the page hides that control instead of showing one that does nothing.

What every shell must keep to (see [the principles](../PRINCIPLES.md)):

- **No network.** The page is read from inside the app. The content policy in `src/main/security.ts` is built into the page for shells that send no headers, and the iPhone and iPad app asks for no network permission and no exception to App Transport Security.
- **Nothing leaves the device** except a file an adult chooses to save or share.
- **Same words, same positions.** The shell must not change how the page lays out the child's screen.

## Where each device stands

| Device | State | What is left |
| --- | --- | --- |
| Windows 10 and 11 | Released | Not yet signed or tested on real hardware |
| macOS | Released | Not yet signed or notarised |
| **iPhone and iPad** | **Beta on TestFlight (build 202610280741); run on the simulator, being tried on real devices** | See [iPhone and iPad](#iphone-and-ipad) |
| Android | **Built; run on the Android emulator (tablet and phone shapes), not yet on a real device** | See [Android](#android). Files, printing, the device's accessibility settings and speech work; linking, Music, movies, school packs and opening other apps do not exist there yet |
| Amazon Fire OS | Not tried | Fire tablets run Android, so the same app should install there (it uses no Google services). Test on a Fire tablet, including its voices |
| Apple Watch | Beta, inside the iPhone and iPad build (watchOS 10 or later) | Sound and linking to be checked on a real watch |
| Apple TV | Beta on TestFlight (build 202610280744; tvOS 17 or later) | Games with the remote, and linking to the iPad, to be checked on a real Apple TV |

### Android

The same page inside an Android app (Capacitor 8, `android/`), written to work on tablets and phones. The Java plugin is `android/app/src/main/java/dev/ruggedspeech/app/RuggedNativePlugin.java`, and it mirrors the iPhone and iPad one for the parts Android has.

### Build and run

You need the JDK (21), and the Android SDK with platform 36 and its build tools (Android Studio brings both; on a Mac without it, `brew install openjdk@21 android-commandlinetools`, then `sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"`). Point `ANDROID_HOME` at the SDK and put `android/local.properties` (`sdk.dir=...`, not kept in git) beside it.

```bash
npm install
npm run android:debug     # builds the page, copies it in, and makes android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

`npm run android:release` makes an unsigned release APK and an Android App Bundle. They have to be signed with your own key before they can be installed or put on Google Play, and that key must be kept: Play will not accept an update signed with a different one. The application id is `dev.ruggedspeech.app`; it cannot change after the first upload to Play. (It is not the iPhone and iPad bundle id, which has no dot and so is not valid on Android.)

### What the app does differently

- Always full screen, and the screen stays on while the app is open. There is no Fullscreen switch and no "Start when the computer starts".
- **Save** (backups, usage files, shared pages) opens Android's own "save to" screen, where the adult picks the folder. **Open** shows its "open from" screen. A file is read as a single piece, so the app refuses anything over 150 MB; a backup with a very large number of photographs may be too big.
- **Print** uses the system print screen, which also saves a PDF.
- **Speech.** Android's web view has no `speechSynthesis` of its own, so the app gives the page one (`src/renderer/platform/androidSpeech.ts`) that speaks through the device's text-to-speech engine. Only voices already installed on the device are offered. If an engine such as Google's has voices still to download, an adult has to download them first (Settings, then System, then Languages, then Text-to-speech), because the app never uses the internet.
- The device's accessibility settings the page follows: Remove animations, High contrast text, Bold text, font size, TalkBack, Switch Access, and screen pinning (the nearest to Apple's Guided Access).
- **Nothing is sent anywhere.** The app has no internet permission, is not copied to a cloud backup or to a new phone, and the page cannot be inspected from outside.
- The camera and microphone are asked for only when you take a photo or record a voice.

### Not there yet

The link to a watch or a television, the Music library, movies kept on the device, handing a school pack to nearby devices, and opening other apps from a button. The page hides each of these on Android (`capabilities` in `nativeBridge.ts`). Android TV is not supported.

### Checked, and not checked

Run on the Android 15 emulator (a tablet, then phone-shaped, and rotated): first-run, voices found and a voice speaking to its end, save and open (and a wrong file type refused), the camera and microphone permissions declared, no internet permission in the built app. **Not yet checked on a real device or a Fire tablet:** how the voices sound, sound while the device is locked or on silent, camera, microphone, print, haptics, TalkBack, Switch Access, and how a large backup behaves.

## Apple Watch and Apple TV

Neither has a web view, so the page cannot run there. They are small native apps (SwiftUI) that share the same words with the iPhone or iPad app, not copies of the whole app.

- **Apple Watch** is a good fit for a few things a child needs in one press: Yes, No, Help, Break, and a handful of favourites, spoken on the watch or on the paired phone. It would be a companion to the iPhone app, with the words sent over the local Bluetooth link between the two (never the internet).
- **Apple TV** has no touch and is used from a distance with a remote, so it suits showing something rather than building a sentence: a visual timetable, First / Then, or the Show page, on a big screen. It needs its own design for moving between buttons with the remote.

Both need the iPhone and iPad app first, because they get their words from it.

## iPhone and iPad

One app for both, written for the iPad first (most children who use AAC on Apple devices use an iPad). It is a native app with the same page inside.

### Build and run

You need a Mac with Xcode (accept its licence once with `sudo xcodebuild -license accept`). If `xcode-select` still points at the command line tools, prefix the commands below with `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`.

```bash
npm install
npm run ios:open        # builds the page, copies it into the app, and opens Xcode
```

In Xcode, pick your team under **Signing & Capabilities**, choose an iPad or iPhone (or a simulator) and press Run. Running on a real device needs only a free Apple ID. TestFlight and the App Store need a paid Apple Developer account.

To build for the simulator from the command line (no signing needed):

```bash
npm run ios:simulator
```

### What the app does differently

- Always full screen. There is no Fullscreen switch and no "Start when the computer starts".
- **Save** (backups, usage files, shared pages) opens the iOS share sheet; choose **Save to Files**. **Open** shows the Files picker.
- **Print** uses the system print sheet (AirPrint).
- The screen is kept awake while the app is open, and speech plays even when the silent switch is on.
- Camera and microphone are asked for only when you take a photo or record a voice.
- A long press on a button holds it (to add a favourite) and does not open the system's copy menu.

### Apple accessibility

| Feature | What the app does |
| --- | --- |
| **Eye Tracking** (iPadOS and iOS 18 or later) | Works with no extra code: it is the system's own pointer and dwell, and every control here is a normal button. Parent Mode, **Access** says how to switch it on and to leave **Hold-to-select** at 0 if Eye Tracking's dwell is used. The app cannot see the gaze, and never asks for it. |
| **Switch Control** and **Voice Control** | Every button is a real button with a name. The always-there bar is a labelled navigation region and each screen is a `main` region. |
| **VoiceOver** | Same names, read aloud. |
| **Reduce Motion, Increase Contrast, Bold Text, text size** | Read from the device and added to the app's own settings, unless an adult turns **Follow this device's accessibility settings** off. The device can only ask for more: it never weakens a choice made in the app. |
| **Guided Access** | Detected and shown in Parent Mode. The app cannot start it: that is a deliberate choice by whoever holds the device, in Settings. |
| **Assistive Access** | The app declares full-screen support (`UISupportsFullScreenInAssistiveAccess`) so it fills the screen instead of sitting in a small frame. |
| **Haptics** | An optional short buzz on a press, off by default. |

Not done yet, and worth doing next, because both need a device to test on:

- **Personal Voice** (a person's own voice, made on the device, iOS 17 and later). The page speaks with the web speech API, which does not offer it. Using it means a native speech path in the Swift plugin (`AVSpeechSynthesizer`) and the voice list in Parent Mode.
- **Gaze from the camera inside the app** (ARKit). It would only help iPads with a TrueDepth camera and iOS before 18, and the system's Eye Tracking is more accurate and works on more devices, so it has been left out.

### Things to know

- **Run on the simulator, not yet on a real device.** The app builds with Xcode and has been run on the iPad Air simulator: first-run, the child's screens, Parent Mode with the PIN, saved data surviving a relaunch, the share sheet, the Files picker, and the device's text size and contrast being followed live. It has not been run on a real iPad or iPhone, so camera, microphone, sound, haptics, printing and Eye Tracking are still to be checked on one.
- **Voices.** iOS speaks with the voices installed on the device. For good offline voices, add an Enhanced or Premium voice in **Settings, Accessibility, Spoken Content, Voices**, before relying on it.
- **Saved data.** Words, photos and settings are kept inside the app. iOS can clear an app's web storage if the device is nearly out of space. Make a backup (Parent Mode, **Backup**) and keep it somewhere safe.
- **Large backups.** A backup with a great many photographs passes through the app as one piece of text, which is slow on an older iPad.
- **Locking the device.** On an iPad, **Guided Access** (Settings, Accessibility) really does stop a child leaving the app. This is stronger than anything the Windows or Mac app can do, and worth setting up. The Parent PIN on its own does not lock the device.
- **Wording.** The app says "this device" in place of "this computer". It does not yet say "iPad" or "iPhone".
- **Phones are tighter.** The child's screens fit an iPhone, but several of the adult screens in Parent Mode are laid out for a bigger screen. Use an iPad for set-up.

### TestFlight

TestFlight is how the app gets onto real iPads and iPhones for testing without the App Store. It needs things only the account holder can do:

1. **An Apple Developer Program membership** (paid, yearly), at [developer.apple.com](https://developer.apple.com/programs/).
2. **Sign Xcode in** to that account: Xcode, Settings, Accounts. This is what lets Xcode make the signing certificate and profile.
3. **An app record** in [App Store Connect](https://appstoreconnect.apple.com), under My Apps, New App, with the bundle identifier from `capacitor.config.ts` (`ruggedspeechaac` unless you changed it).
4. **Your team ID** (ten letters and digits, in the Membership page).

Then, from this folder:

```bash
APPLE_TEAM_ID=ABCDE12345 npm run ios:testflight     # iPhone, iPad and the Apple Watch app inside it
APPLE_TEAM_ID=ABCDE12345 npm run tvos:testflight    # Apple TV
```

That builds the page, makes a signed release archive, and uploads it. After Apple has processed it (a few minutes) it appears under **TestFlight** in App Store Connect. Add yourself as an internal tester and install it from the TestFlight app. External testers need a short Apple review first, and a privacy policy address.

Questions Apple asks on the first upload:

- **Export compliance.** The app uses encryption only for the optional backup passphrase, through the system's own cryptography. That normally counts as exempt, but it is a legal statement made by the account holder, so it is left for you to answer.
- **Privacy.** Data Not Collected, no tracking (see below).

### Adding the app to the App Store

The listing text, answers, screenshots and reviewer notes are all in [app-store.md](app-store.md), with the short list of steps only the account holder can do. If an upload or an export says **PLA Update available**, Apple has a new Program License Agreement waiting: the account holder has to accept it at developer.apple.com (Agreements) and in App Store Connect before Xcode can sign or upload anything.

The answers are simple, because nothing is collected: **Data Not Collected**, no tracking, no accounts. The camera and microphone descriptions the review asks for are already in `ios/App/App/Info.plist`, and the privacy manifest is `ios/App/App/PrivacyInfo.xcprivacy`. The bundle identifier is `ruggedspeechaac`; change it in Xcode (and in `capacitor.config.ts`) before the first upload, because it cannot change afterwards.

## Apple Watch and Apple TV

Native SwiftUI apps in `apple/Watch` and `apple/TV`, sharing the starter words in `apple/Shared/Vocabulary.swift` (generated from the app's own vocabulary by `npm run apple:vocabulary`, and checked by a test). One Xcode project (`ios/App/App.xcodeproj`, made from `ios/App/project.yml` by XcodeGen, `npm run apple:project`) holds the iPhone and iPad app, the Watch app (embedded in it) and the Apple TV app.

Each works **on its own, with no internet and no iPhone or iPad**, and does more when linked to the iPhone or iPad app, where the games, drawing, music, My body and the rest live.

### On their own
- **Apple Watch:** Yes, No, Break, Toilet, Finished, Question, Say again and Give me time in a fixed grid, with Help, Words (the Talk pages), Feelings, a traffic light and settings. It speaks only when something is pressed.
- **Apple TV:** Talk (sentence strip, fixed word grid, always-there bar), Feelings, Help, Traffic light (full screen, for the room) and Settings. A focus outline instead of animation.

- **Games on the Apple TV:** **Find the word** and **Snap**, made from the same words, on the big screen (no score against anyone, no clock, nothing moves, and nothing speaks unless pressed). A third tile, **More on the iPad**, opens Games on the iPad once linked, for Rollercoaster, Draw, Jokes, Music, Piano, Seasons and Make a tree.
- **Sound on the Apple Watch:** the watch asks for its audio session before every word, which a watch needs before it will play through its own speaker. If a watch is silent, check Silent Mode and the volume, and that no Bluetooth headphones are connected. This was changed after a report of no sound on a real watch and has not yet been heard on one.

### The iPad as the controller, and games for the family

With the link on, a game on the television asks the iPad to show its buttons: a question and up to eight big buttons that stay in the same places for the whole question. Pressing one sends it to the television. The iPad's person can play every game this way, and the others use the Siri Remote.

- **Find the word** and **Snap** use the iPad for the words, **Hear the word**, **SNAP!** and **Turn the next card**.
- **Silly Sentences:** each person chooses one word in turn (who, what they wanted to do, where) from the boards' own words, and the television reads the silly sentence out when someone presses **Hear it**.
- **Feelings Stories:** a short story, and how the person in it feels. Whoever's turn it is chooses from four feelings, and everyone talks about why.
- **Would You Rather?:** two things, everyone chooses in turn, then the television shows who chose what and everyone says why.

Two to four people play, taking turns, with Player 1 on the iPad. There are no scores and no clocks, nothing moves, and nothing speaks unless a button is pressed. The television only accepts a press from the iPad while a game is on its screen, and the iPad only shows the controller when an adult has turned the link on and the child's screen is open (never over Parent Mode or School Mode).

### Kept in step with the iPad

The television uses the iPad's boards (a hidden word, or one not yet in the word stage, is an empty place so nothing else moves), voice speed, pitch, volume and pronunciations, pictures and words, muted colours, text size, contrast and what a press does. It keeps the last it was sent and asks again when it connects. Photos stay on the iPad, so a photo button is its word alone on the television. An extra switch, **Show the sentence being built, and what was said, on the Apple TV** (off to begin with), fills the television's **Showing** tab.

### Linked to the iPhone or iPad (off until an adult turns it on)
Parent Mode, Access, **Link with the Apple Watch and Apple TV**.

- **Watch:** paired watches need no code (Bluetooth, through WatchConnectivity). It shows the iPhone's Favourites, today's plan (a Now card on its first page), shares the traffic light, and has an **On iPhone** page that opens Games, Draw, Music, My Day, First / Then, My body, Feelings & Help, My Pages, Keyboard or Talk on the iPhone.
- **Apple TV:** the television shows a four-digit code; an adult types it into the iPad. It then connects over the home wifi (MultipeerConnectivity, encrypted, never the internet) and the iPad lets in only a television that gives that code (five wrong tries and it stops listening). The television gets an **iPad** tab that opens the same pages on the iPad, plus the iPad's Favourites, today's plan and the traffic light on the big screen.
- **What is sent:** the Favourites, today's plan, the traffic light and which page is open. Never what the child has said or typed.
- **What another device may ask:** to open an ordinary page, or to change the traffic light. Never to speak, never to open Parent Mode or School Mode, and nothing is applied while an adult has one of those open.

Checked on the simulators: the iPad and the Apple TV found each other, the code was accepted ("1 connected" in Parent Mode), and everything builds for iOS, watchOS and tvOS. The watch pairing path, the remote on the television, and a real network are not yet checked.

### Not done yet
CI for the new targets, an iPhone-simulator pass over Parent Mode at phone width, and TestFlight (needs the paid membership).
