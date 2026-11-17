# App Store listing

Everything to paste into App Store Connect to put Rugged Speech (iPhone, iPad, Apple Watch and Apple TV) in front of Apple's review. The wording is honest about what the app is: a free communication aid that has not yet been reviewed by a speech and language therapist or tried with children. Change it if that stops being true.

Only the account holder can do the steps in [What only you can do](#what-only-you-can-do): they involve your Apple ID, legal statements and contact details.

## Before you start

| Need | Where | State |
| --- | --- | --- |
| Privacy policy page | https://www.ruggedspeech.dev/privacy (`website/privacy.html`) | Written. **Must be live before you submit.** Deploy the website: `cd website && vercel deploy --prod` |
| Support page | https://www.ruggedspeech.dev/support (`website/support.html`) | Written. Deploy with the privacy page |
| Screenshots | `marketing/app-store/` | Made from the simulators, at the sizes Apple asks for (see [Screenshots](#screenshots)) |
| Privacy manifests | `ios/App/App/PrivacyInfo.xcprivacy`, `apple/Watch/PrivacyInfo.xcprivacy`, `apple/TV/PrivacyInfo.xcprivacy` | In place. The Watch and Apple TV apps keep a few settings in `UserDefaults`, which Apple wants a reason for (CA92.1) |
| A new build for review | `npm run ios:testflight` and `npm run tvos:testflight` | The builds already in TestFlight are older than the current code. Upload new ones, wait for Apple to process them, then pick them in the version |
| Bundle identifier | `ruggedspeechaac` | Already registered and in use |

## App information

| Field | Value |
| --- | --- |
| Name | Rugged Speech |
| Subtitle (30) | AAC that works without wifi |
| Primary language | English (U.K.) |
| Bundle ID | ruggedspeechaac |
| Primary category | Education |
| Secondary category | Utilities |
| Content rights | Does not contain, show or access third-party content |
| Price | Free, no in-app purchases |
| Copyright | 2026 Sumner Development Operations Group LTD |

**Why not Medical?** The Medical category invites questions about clinical claims and regulation. Rugged Speech says plainly that it is not a medical device. **Why not "Made for Kids"?** That category has extra rules about who the app is for and about links out of the app. This app is for children but is set up and controlled by an adult, and it is also for teenagers and adults who find speech hard. You can still choose it if you prefer; nothing in the app would break its rules (no ads, no analytics, no links to the web), but it has not been checked against them line by line.

## URLs

| Field | Value |
| --- | --- |
| Support URL | https://www.ruggedspeech.dev/support |
| Marketing URL | https://www.ruggedspeech.dev |
| Privacy Policy URL | https://www.ruggedspeech.dev/privacy |
| Privacy Policy URL, if the Apple TV version asks for its own | https://www.ruggedspeech.dev/privacy-apple-tv (`website/privacy-apple-tv.html`) |

## Version 1.0

**Promotional text (170 characters, can be changed at any time without a new review)**

> Big picture buttons that speak, for children and young people who find speaking hard. Free, no account, no wifi needed, and nothing leaves the device.

**Keywords (100 characters)**

> AAC,communication,speech,autism,SLCN,stammer,symbols,talk,special needs,SEN,school,voice,child,aid

**What's New**

> The first release of Rugged Speech.

**Description**

```
Rugged Speech is a free communication (AAC) app for children and young people whose speech is difficult, unreliable or tiring: autistic children, children with speech, language and communication needs, children who stammer, and anyone who finds the words hard to reach some of the time.

Press big, colour-coded picture buttons to build a sentence and hear it spoken. The buttons never move, so a child can learn where everything is. Speech is always welcome alongside it: AAC supports talking, it doesn't replace it.

PRIVATE, AND ALWAYS THERE
• Works with no wifi and no internet, always.
• No account, no adverts, no analytics and no tracking. Nothing about your child is ever sent anywhere.
• Nothing is spoken unless someone presses something.

WHAT IS INSIDE
• Talk: a fixed board of core words and folders (Food, Feelings, Play, People, Places, Doing).
• A keyboard with word suggestions, saved phrases and sentence starters.
• Feelings, Help and Calm; a traffic light that shows, without words, whether you want to be spoken to; and My body, for pointing to where it hurts.
• My Day and First / Then, to show what is happening now and next.
• Games with no scores and no clocks: Find the word, Snap, Rollercoaster, Draw, Jokes, Piano and more.
• Your own photos and your own recorded voices on any button.
• Parent Mode, behind a PIN, for everything an adult changes. School Mode for school staff, with timetables, targets, notes and a handover sheet.
• Backups you save yourself, optionally protected with a passphrase.
• Ways of pressing: touch, switch scanning and hold-to-select, and it follows your device's own accessibility settings, including Switch Control, Voice Control, VoiceOver, larger text and Increase Contrast.

ON YOUR OTHER APPLE DEVICES
• An Apple Watch app with the few things a child needs in one press.
• An Apple TV app with the same words on the big screen, and family games. An adult can link it to the iPad over your home wifi, which never reaches the internet.

PLEASE NOTE
Rugged Speech is a communication aid, not a medical device. It is free and open source and is new: its starter words have not yet been reviewed by a speech and language therapist, and it has not yet been tried with children. Please use it alongside other ways of communicating, and ask a speech and language therapist what is right for your child.
```

(Apple asks that the description does not mention other platforms' stores or products, so it names none.)

## Age rating

Answer **None** to every question in App Store Connect's age-rating form. Notes for the ones that look close:

- *Medical or wellness information*: None. "Medical Info" and "About me" hold only what an adult types in; the app gives no medical information or advice.
- *Unrestricted web access*: No. The app makes no web connection and has no browser.
- *User-generated content / messaging / chat*: None. Nothing is shared between people or sent anywhere.
- *Gambling, contests, horror, violence, mature themes, alcohol, tobacco, drugs*: None.

The result is **4+**.

## App Privacy

- **Data collection:** *Data Not Collected.* Nothing is sent off the device, so nothing is collected by the developer. (Apple counts data as "collected" only when it leaves the device.)
- **Tracking:** No.
- The privacy manifests in the app say the same, and list no tracking domains.

## Export compliance

The app's one use of encryption is the optional passphrase on a backup (AES-GCM, in the page's built-in cryptography), and the encrypted Apple link between the iPad and the Apple TV (Apple's own MultipeerConnectivity). It uses only the encryption built into the operating system and the web view.

The usual answer for that is: **uses encryption, but it is exempt** (standard encryption provided by the operating system). That is a legal declaration made by the account holder, so it is left to you to confirm. If you are happy with it, adding this to `ios/App/App/Info.plist` stops App Store Connect asking at every upload:

```xml
<key>ITSAppUsesNonExemptEncryption</key>
<false/>
```

It has **not** been added for you.

## App Review Information

- **Contact:** your name, a phone number Apple can reach, and aac@communitystack.io. (Apple may call.)
- **Sign-in required:** No. There are no accounts.
- **Demo account:** not needed.

**Notes for the reviewer** (paste as it is):

```
Rugged Speech is an augmentative and alternative communication (AAC) app for children and young people who find speaking hard. It is a native app: the interface is shown in a web view, but it is not a website. Everything is inside the app, it makes no network connection of any kind, and it uses native features a website cannot: saving and opening files through the system share sheet and Files picker, AirPrint, haptics, the device's own accessibility settings (Guided Access, Switch Control, VoiceOver, Reduce Motion), the device's Music library, and a local link to the family's own Apple Watch and Apple TV.

There is no account and nothing to sign in to. No data is collected (App Privacy: Data Not Collected).

To try it:
1. Open the app. A short set-up asks for a voice, a grid size and colours. Everything can be skipped or left as it is.
2. At the end, set a Parent PIN: any four digits (for example 1234), entered twice. The app then shows a four-word recovery code; press "I've written it down".
3. Press Talk on the Home screen, then words, to build a sentence, and press Speak. Speech is made by the iPad's own voices and only ever happens when something is pressed.
4. Parent Mode (top right, then your PIN) is where an adult changes settings, adds photos and voices, saves a backup, and links the Apple TV. School Mode is a separate area for school staff.

Permissions: the camera and microphone are asked for only if you choose to take a photo or record a voice for a button. Local network access is asked for only if an adult turns on the optional link to an Apple TV in Parent Mode, and it never reaches the internet. The Music library is asked for only if an adult chooses a song from it.

The Apple Watch app works on its own. The Apple TV app works on its own with the Siri Remote; to see it linked to the iPad, open Parent Mode, Access, and type the four-digit code that the Apple TV shows.

Rugged Speech is a communication aid, not a medical device, and makes no medical claims.
```

## Screenshots

Made from the simulators, with the app set up for a child called Lucy and the sentence "I want more" built. They are in `marketing/app-store/`.

| Set | Size | Folder |
| --- | --- | --- |
| iPad 13-inch (the one Apple requires for iPad) | 2064 × 2752 | `ipad/` (Home, Talk, Feelings, Games, Keyboard) |
| iPhone 6.9-inch (the one Apple requires for iPhone) | 1320 × 2868 | `iphone/` (Home, Talk, Feelings, Games) |
| iPhone 6.3-inch (App Store Connect may ask for this slot instead; it takes 1206 × 2622 or 1179 × 2556) | 1206 × 2622 | `iphone-6.3/` (the same four screens, from the iPhone 18 Pro simulator) |
| Apple Watch (Ultra 3 size) | 422 × 514 | `watch/` (one) |
| Apple TV | 1920 × 1080 | `appletv/` (one) |

Apple scales these down for smaller devices, so no other iPad sizes are needed. For iPhone, use whichever slot App Store Connect shows: the 6.9-inch set, or the 6.3-inch set if it asks for 6.1 or 6.3-inch displays. Short screenshot captions are optional; if you want them, these fit: *Build a sentence, one tap at a time* (Talk), *Say how you feel* (Feelings), *Play with no scores and no clocks* (Games), *Type it* (Keyboard).

My body is deliberately not in the screenshots: the figure and its words are for safeguarding and are better met inside the app than on a store page. The Apple TV and Apple Watch have one screen each because the tools used could not move around the television app.

## What Apple may ask about

- **Guideline 4.2 (minimum functionality / a website in an app).** Answered in the reviewer notes above: there is no website, no network, and several native features. If Apple pushes back, the list in `docs/platforms.md` ("What the app does differently") is the evidence.
- **Guideline 1.4.1 (medical).** The app makes no clinical claims, and the listing says it is not a medical device and not yet reviewed by a therapist.
- **Guideline 5.1.1 (privacy).** Privacy policy is linked; no data is collected; every permission string says why the permission is wanted.
- **Guideline 2.1 (completeness).** The app must not crash on a fresh install. It has been run from a fresh install on the iPad and iPhone simulators for these screenshots. It has **not** been run on a real iPhone, iPad, Apple Watch or Apple TV, and the Apple TV remote and the iPad-to-Apple-TV link have only been checked on simulators (see `docs/platforms.md`). Reviewers test on real devices.

## Things I noticed that you may want to change before or after

- **Voices.** On the iPad the "Choose a voice" step lists every voice on the device, in every language, including novelty voices (Bad News, Bells, Boing, Bubbles, Cellos, Jester, Organ, Wobble). A child or adult can pick one by accident. Filtering the list to the device's language and leaving the novelty voices out would be kinder.
- **iPhone layout of Parent Mode** is tight (see the TestFlight notes). The iPad is the intended device for set-up.

## What only you can do

1. **Deploy the website** so the privacy and support pages are live: `cd website && vercel deploy --prod`.
2. **Upload new builds**: `APPLE_TEAM_ID=29RA4874Y6 npm run ios:testflight` and `npm run tvos:testflight`. (The Apple Watch app is inside the iOS build.) Wait for the "processing" email.
3. In App Store Connect, open the app, **create version 1.0** and paste the sections above. Add the screenshots. Choose the processed builds for iPhone/iPad (with the watch app) and for Apple TV.
4. Fill in **App Privacy**, **Age Rating**, **Export Compliance** and **App Review Information** (your contact details) as above.
5. **Choose how it is released** (manually after approval, or automatically). Manual is safer for a first release.
6. **Press Add for Review, then Submit for Review.** Apple usually answers within a day or two.
7. After approval, update the website's install section: change "beta on TestFlight" wording to a link to the App Store page, and say so in the website's status list.
