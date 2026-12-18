<div align="center">

<img src="android/app/src/main/res/drawable/pipto.png" width="96" alt="Pipto icon" />

# Pipto

**An offline, private organizer for Android: notes, tasks, study roadmaps, weekly targets, habits, saved recipes and cards, in one encrypted app.**

![Android](https://img.shields.io/badge/Android-Capacitor%208-3DDC84?logo=android&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?logo=javascript&logoColor=black)
![Java](https://img.shields.io/badge/Java-native%20plugins-ED8B00?logo=openjdk&logoColor=white)
![Offline](https://img.shields.io/badge/data-offline%20%26%20encrypted-5B4BDB)
![Version](https://img.shields.io/badge/version-1.5-blue)

</div>

<p align="center">
  <img src="docs/screenshots/home.png" width="200" alt="Home screen" />
  <img src="docs/screenshots/roadmap.png" width="200" alt="Study roadmap" />
  <img src="docs/screenshots/weekly.png" width="200" alt="Weekly targets" />
  <img src="docs/screenshots/habit-stats.png" width="200" alt="Habit statistics, dark mode" />
</p>

---

## Contents
- [Why Pipto](#why-pipto)
- [Features](#features)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Security and privacy](#security-and-privacy)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Feature guides](#feature-guides)
- [Roadmap](#roadmap)

---

## Why Pipto

The things worth keeping are spread across apps: a recipe Reel saved on Instagram, a grocery task in a to-do app, a DSA study plan in a notes file, a habit tracker somewhere else. Pipto puts them in one place, **works fully offline**, and keeps personal data **encrypted on the device**. There's no account to create, no server and no cloud sync.

It started as a PWA and became a native Android app with Capacitor, adding what a browser can't do well: biometric unlock, the Android share sheet, reliable local notifications, dictation and Keystore-backed encryption.

## Features

### 📝 Capture
- **Notes, tasks and links** from one quick-add bar: tap **Note**, **Task** or **Speak**.
- **Voice input:** say *"Add milk and coffee to tasks"* and Pipto creates the tasks (speech-to-text through the Android speech recognizer).
- **Share to Pipto:** share a link or text from Instagram, YouTube or the browser through the Android share sheet. You review it before saving, and duplicate Instagram posts are detected even when tracking codes differ.
- **Collections:** Food, Travel, Movies, Music, or your own; star items and sort them.

### 🗺️ Study roadmaps
- **Bulk create** a plan by pasting text (see [`DSA-roadmap.txt`](DSA-roadmap.txt)). Each line becomes a dated milestone, and lines starting with `-` become subtasks.
- Handles **December→January rollover**: a date without a year that falls after December moves into the next year.
- When you edit a deadline, choose to **shift all later milestones** by the same number of days or keep them fixed.
- Progress weights each milestone equally, a mountain-path progress card shows how far along you are, and an optional **evening reminder opens the active milestone**.

### 🎯 Weekly targets
- Repeating goals like *"3 gym sessions a week"* for a set number of weeks, until a date, or ongoing, **without creating copies** of a task.
- A ✓ check-in for each session and − to undo; each week starts from zero.
- A progress ring and a **six-week history chart**.

### 🔁 Habits
- **Build** habits (daily minimum) or **reduce** them (daily maximum), all counted.
- **7, 28 and 90-day statistics:** days on target, best run, averages per logged day, and context tags.
- **Explicit zero vs. missing day:** "Log zero" records a real zero; days you don't log stay blank and are left out of averages.

### 🍳 Recipes
- Save a recipe Reel, then **"Fill from notes"** turns a pasted caption (English or Hindi headings) into ingredients and steps.
- Filter by *To try*, *Cooked* or *≤ 30 min*, or tap **Pick for me**.
- Tick the ingredients you already have and **send the rest to Tasks**; duplicate tasks are skipped.
- **Cooking mode** walks through the steps and marks the recipe as cooked.

### 💳 Cards and private notes
- Card details and private notes are kept behind **app lock**. There's deliberately no CVV field.

### 🔔 Evening review
- An optional daily notification at the time you choose summarises unfinished tasks, weekly targets and the active roadmap milestone. Tapping it opens the right screen.
- Reminders are **rescheduled after a reboot**.

### 🎨 Polish
- Light and dark themes, haptic feedback through the system's own effects, support for **reduced motion**, and layouts tested on screens from 320 to 768 px wide.

## Screenshots

| Home | Roadmap | Weekly targets | Habit stats |
|---|---|---|---|
| <img src="docs/screenshots/home.png" width="180"/> | <img src="docs/screenshots/roadmap.png" width="180"/> | <img src="docs/screenshots/weekly.png" width="180"/> | <img src="docs/screenshots/habit-stats.png" width="180"/> |

| Recipes | Cards | Note | Roadmap (dark) |
|---|---|---|---|
| <img src="docs/screenshots/food.png" width="180"/> | <img src="docs/screenshots/cards.png" width="180"/> | <img src="docs/screenshots/note.png" width="180"/> | <img src="docs/screenshots/roadmap-dark.png" width="180"/> |

*Screenshots use synthetic data.*

## Architecture

```mermaid
flowchart TB
    subgraph Web["Web layer (src/ → esbuild → www/)"]
        UI[main.js · planner.js · habit-screen.js]
        Logic[roadmap.mjs · weekly.mjs · habits.mjs<br/>pure date and scoring logic]
        Backup[backup.js<br/>PBKDF2 + AES-GCM]
    end
    subgraph Bridge["Capacitor 8 bridge"]
        Plugins[App · Haptics · Local Notifications · Share<br/>Speech Recognition · Filesystem · Social Login]
    end
    subgraph Native["Native Android (Java)"]
        Store[PiptoStore plugin<br/>SQLite + Keystore AES-GCM + BiometricPrompt]
        Review[ReviewReceiver + ReviewClock<br/>AlarmManager evening review, boot reschedule]
        Share[Share-sheet intent handler]
    end
    UI --> Logic
    UI --> Backup
    UI <--> Plugins
    UI <--> Store
    Store --- Share
    Review -->|notification tap opens screen| UI
```

| Layer | Technology | Role |
|---|---|---|
| UI | Vanilla JavaScript (ES modules), CSS, [Lucide](https://lucide.dev) icons | Screens, navigation, interactions |
| Domain logic | Pure modules: `roadmap.mjs`, `weekly.mjs`, `habits.mjs` | Date maths, rollover, progress, statistics. No DOM, so they're unit-testable |
| Build | **esbuild** (`build.mjs`) | Bundles and minifies `src/` into `www/` (targets Chrome 100) |
| Native shell | **Capacitor 8** | Packages the web app as an Android app and exposes native APIs |
| Native code | **Java** custom plugin `PiptoStore`, `ReviewReceiver`, `ReviewClock` | Encrypted storage, biometrics, share intents, alarms |
| Storage | **SQLite** on Android; `localStorage` in the browser preview | The whole collection is saved in one transaction on each save |
| Tests | Node test scripts + **Playwright** (headless Edge) + a Java assertion test | Domain logic, end-to-end UI flows, native calendar maths |

## Security and privacy

- **Encryption at rest:** on Android, data is encrypted with an **AES-256-GCM** key generated and held in the **Android Keystore**, so the key never leaves secure hardware where the device supports it.
- **App lock:** uses **BiometricPrompt** with a fallback to the device PIN or pattern. Private notes and cards need app lock turned on before they can be saved, and stay out of search while the app is locked.
- **Encrypted backups:** export files are encrypted with **AES-GCM** using a key derived by **PBKDF2-SHA256 with 600,000 iterations** from a passphrase of at least 12 characters, with a random salt for each file. Restoring shows the item count before anything is replaced.
- **No server:** Pipto has no backend, analytics or cloud sync. Optional Google sign-in is only used for a local greeting, and the ID token is discarded.
- **Minimal permissions:** notifications, microphone (only for dictation), biometrics, and boot-completed (to reschedule reminders).

See [PRIVACY.md](PRIVACY.md) for the full privacy notice.

## Getting started

**Requirements:** Node 22+, JDK 21, Android SDK 36 with Build Tools 35.0.0, and `JAVA_HOME` and `ANDROID_HOME` set.

```bash
git clone https://github.com/naman1208inspiron/Pipto.git
cd Pipto
npm ci
```

**Preview in a browser**

```bash
npm run build
npm start            # http://127.0.0.1:41739/
```
On Windows you can also double-click **`Start Pipto.cmd`**. The browser preview stores data unencrypted in `localStorage`, so use test data there.

**Build the Android app**

```bash
npm run sync                       # build web assets + cap sync android
cd android
./gradlew :app:assembleDebug       # Windows: .\gradlew.bat :app:assembleDebug
```
The APK is written to `android/app/build/outputs/apk/debug/`. Copy it to a phone and install it. On Windows, `build-android.ps1` runs the same build with lower memory limits and checks the APK's signature and assets.

Release builds, Google sign-in setup and moving data over from the old PWA are covered in **[BUILD.md](BUILD.md)**.

## Testing

```bash
npm test                     # full browser suite (Playwright, headless Edge)
node test-roadmap.mjs        # roadmap parsing, rollover, deadline shifting
node test-weekly.mjs         # weekly ranges, quotas, scheduling
node test-habits.mjs         # habit UI flows
node test-habit-model.mjs    # habit statistics model
node test-planner.mjs        # planner flows, encrypted roadmap export
```

The browser suite uses **synthetic data** and simulates native callbacks: unlock, dictation, reminder taps and backup/restore with correct and wrong passphrases. It checks layouts at **320, 360, 390 and 768 px** widths with a fixed time zone (Asia/Kolkata), so date logic is tested deterministically. `ReviewClockTest.java` checks the native evening-review calendar maths with assertions enabled.

## Project structure

```
Pipto/
├── src/                      # Web app source
│   ├── main.js               # App shell, navigation, notes, tasks, collections, cards
│   ├── planner.js            # Roadmaps and weekly-target screens
│   ├── habit-screen.js       # Habit logging and statistics UI
│   ├── roadmap.mjs           # Roadmap parsing, date rollover, deadline shifting
│   ├── weekly.mjs            # Weekly ranges, quotas, history
│   ├── habits.mjs            # Habit starters and scoring
│   ├── backup.js             # PBKDF2 + AES-GCM encrypted backups
│   ├── transfer.{html,js}    # One-time PWA → app data transfer page
│   └── *.css                 # Styles (merged into one file at build time)
├── android/                  # Capacitor Android project
│   └── app/src/main/java/app/pipto/organizer/
│       ├── MainActivity.java
│       ├── PiptoStore.java       # SQLite + Keystore encryption + biometrics + share intents
│       ├── ReviewReceiver.java   # Evening review alarm and notification
│       └── ReviewClock.java      # Next-trigger time calculation
├── docs/screenshots/
├── build.mjs                 # esbuild bundling
├── preview.mjs               # Local preview server
├── test*.mjs                 # Test suites
├── BUILD.md                  # Build, release and migration guide
├── PRIVACY.md
└── Habits.md · Roadmaps.md · Weekly-targets.md · Pipto-research.md
```

## Feature guides

| Guide | What it covers |
|---|---|
| [Roadmaps.md](Roadmaps.md) | Writing a bulk roadmap, date rules, progress, reminders |
| [Weekly-targets.md](Weekly-targets.md) | Design research, planning targets, reading the progress ring, evening notification rules |
| [Habits.md](Habits.md) | Build vs reduce, logging rules, statistics definitions |
| [Pipto-research.md](Pipto-research.md) | From saving a recipe Reel to cooking it: product research and next priorities |

## Roadmap

- [ ] "Cook this weekend": schedule a saved recipe with a reminder that opens it
- [ ] Recipe from screenshot with on-device text recognition
- [ ] Optional end-to-end encrypted sync between devices
- [ ] Play Store release

---

<sub>Built by [Naman Sharma](https://github.com/naman1208inspiron).</sub>
