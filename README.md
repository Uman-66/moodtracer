# Moodtracer

A private, offline mood, productivity and task journal for Android. Each day can get one mood score from 1 to 10. The Year in Pixels view shows all 365/366 days as small coloured tiles, so the shape of a year is visible at a glance.

- **App:** Next.js (App Router) · React · TypeScript · Tailwind CSS · Lucide icons · Recharts
- **Android:** Capacitor WebView shell + native Java SQLite plugin (`MoodtracerDbPlugin.java`)
- **Storage on Android:** local SQLite file `moodtracer.db` in the app's private storage
- **Current version:** 1.4.0 (`versionCode 3`, app id `com.moodtracer.app`)
- **No login, no account, no cloud, no analytics.** On Android the app works fully offline.

The latest debug APK is in this repository: [`moodtracer-debug.apk`](./moodtracer-debug.apk) (version 1.4.0).

## Features

### Overview / Today
- Today's check-in: pick a mood score (1–10), add an optional title, note and tags, then save. One entry per date.
- Year in Pixels for any year, with recorded-day count and compact mood legend. Tap a day to open it.
- Three summary stats: average mood this month, days tracked this month, current check-in streak.
- Latest three entries, with a link to the full Journal.
- Quick links to the default calendar view and to Settings.

### Mood check-in
- Ten mood levels from 1 (Terrible) to 10 (Outstanding), each with a fixed colour and label.
- One permanent entry per date. Saved entries open read-only; edit and delete are not offered and are rejected by the database.
- Duplicate-date saves are rejected and the existing entry is shown instead.
- Tags can be created and selected while writing a check-in. A tag that is used by an entry is locked.

### Tasks
- A primary **Tasks** tab in the mobile bottom navigation and a link in the desktop sidebar.
- One task list per month (`YYYY-MM`). Move with previous / next / This month, and add tasks to any month at any time.
- Monthly progress card: done of total tasks, percentage and progress bar.
- Mark a task done or open with its checkbox; delete a task after a confirmation dialog.
- **Yearly tasks** chart at the bottom of the page: twelve month columns show done/total and the done share as bar height. Tap a month to open that month's list.

### Productivity
- Separate score from 1 to 10 with its own labels and colour palette, independent of mood.
- One permanent productivity entry per date, with optional title and notes; saved dates are read-only.
- **Month in Pixels** calendar, **Year in Pixels** grid, recent days list and a separate **Productivity journal**.

### Calendars and Journal
- **Daily** view: one day with its entry and navigation.
- **Weekly** view: week strip with stats; week start can be Monday or Sunday.
- **Monthly** view: weekday-aligned month grid with touch-friendly tiles and tooltips.
- **Year in Pixels:** twelve month columns (January–December) and day rows 1–31; leap years include 29 February. Hover, focus or tap a tile for the exact date and score.
- **Journal:** search title and notes, filter by date range, mood or tag, and page through entries grouped by month (10 per page).
- **Insights:** mood trend over a chosen period, mood distribution, monthly comparison, consistency and all-time summary stats.

### Settings
- **Appearance:** Dark or Light blue glass theme.
- **Default calendar view:** Daily, Weekly, Monthly or Yearly.
- **Week starts on:** Monday or Sunday.
- **Export JSON backup:** includes mood entries, tags and tag links, productivity entries and tasks.
- **Export CSV:** mood entries with date, score, label, title, notes, tags and timestamps (for spreadsheets).
- **Import backup:** choose a JSON backup, review a preview (new vs existing mood entries, productivity entries, tasks and tags), then save. Existing dates and existing tasks (same month and title) are always kept unchanged.
- On Android, export files are saved to Downloads on Android 10+ or sent through the system share sheet on older versions.

### Navigation and design
- Mobile: top bar with **Check in**, and a bottom navigation bar (Home, Tasks, Productivity, Year, Journal, More). The More sheet holds Daily, Weekly, Monthly, Insights, Settings and other sections.
- Desktop: left sidebar with every section.
- Dialogs take keyboard focus, keep Tab inside, and return focus to the button that opened them. Segmented settings use arrow keys. Reduced-motion preferences are respected.

## Mood and productivity scales

Mood levels (fixed colours):

| Score | Label | Colour |
|---|---|---|
| 1 | Terrible | `#B71C1C` |
| 2 | Very Bad | `#D32F2F` |
| 3 | Bad | `#E64A19` |
| 4 | Low | `#F57C00` |
| 5 | Below Average | `#FBC02D` |
| 6 | Okay | `#DCE775` |
| 7 | Good | `#9CCC65` |
| 8 | Very Good | `#66BB6A` |
| 9 | Excellent | `#2EAD59` |
| 10 | Outstanding | `#087F46` |

Days without an entry use a neutral colour (`--empty-cell`) that follows the selected theme.

Productivity levels: 1 Scattered, 2 Very low, 3 Low, 4 Unfocused, 5 Steady, 6 Good flow, 7 Focused, 8 Very focused, 9 Exceptional, 10 In the zone. Each has its own colour, separate from the mood colours.

Source of truth: `frontend/src/lib/moods.ts` and `frontend/src/lib/productivity.ts`. The native plugin keeps the same mood labels and colours for API replies and CSV export.

## Data and offline behaviour

On Android, the app is a static web export bundled inside the APK. Every read and write goes through the native plugin, which opens the local SQLite file `moodtracer.db`:

- `daily_entries` — one row per date: `mood_score` (1–10), `title`, `notes`, timestamps.
- `tags`, `daily_entry_tags` — tag names/colours and links to mood entries.
- `productivity_entries` — one row per date: `score` (1–10), `title`, `notes`, timestamps.
- `tasks` — monthly tasks: `month` (`YYYY-MM`), `title` (1–200 characters), `is_done`, `completed_at`, timestamps.
- SQLite triggers block updates and deletes on `daily_entries`, `daily_entry_tags`, referenced tags and `productivity_entries`. Entries are append-only; only tasks can be toggled or deleted.
- Dates are stored as local `YYYY-MM-DD` strings, so a day never shifts because of timezone conversion. Timestamps are stored in UTC.
- A backup file is JSON: `{ version: 1, exported_at, tags, entries, productivity_entries, tasks }`. Import validates the file, previews the counts, and adds only new records. Existing mood dates, productivity dates and tasks with the same month and lowercase title are skipped.
- Settings (theme, default view, week start) are stored in the device's local storage under `moodtracer.settings.v1`.

The Android app makes no network calls in normal use. The manifest keeps Capacitor's standard `INTERNET` permission, but all app data stays on the device. To move data to a new phone, export a JSON backup and import it there. Uninstalling the app deletes the database, so export first.

## Project layout

```
.
├── frontend/                          Next.js app + Capacitor Android project
│   ├── src/app/                       Pages: /, /tasks, /productivity, /productivity/journal,
│   │                                  /daily, /weekly, /monthly, /yearly, /insights, /journal, /settings
│   ├── src/components/                layout, calendars, charts, entries, mood, providers, ui, and tests
│   ├── src/lib/                       api client + native bridge, types, date helpers, moods, productivity
│   ├── src/app/api/[...path]/route.ts Browser-only same-origin proxy to a FastAPI backend (not used on Android)
│   ├── android/                       Android project; native plugin in
│   │                                  app/src/main/java/com/moodtracer/app/MoodtracerDbPlugin.java
│   ├── capacitor.config.ts            appId com.moodtracer.app, webDir out
│   └── package.json
├── docs/superpowers/                  Design and plan documents for the Monthly Tasks feature
├── design/                            Standalone Hairline figure of the Year in Pixels grid
├── supabase/migrations/               PostgreSQL migration from the original server setup (optional)
├── render.yaml                        Render blueprint from the original server setup (optional)
├── .github/workflows/build-apk.yml    GitHub Actions workflow that runs checks and builds the debug APK
├── moodtracer-debug.apk               Latest debug APK (version 1.4.0)
└── README.md
```

## Install the Android app

1. Copy `moodtracer-debug.apk` to your Android phone.
2. Open the file and allow installation from this source when Android asks.
3. Open Moodtracer. The database is created on first launch.

The APK is a debug build signed with the default debug key. It is for personal use and sideloading, not for the Play Store.

## Build and test

Requirements: Node 22+, npm, JDK 21 and the Android SDK (build-tools 36.0.0). The Capacitor build script uses POSIX shell commands, so on Windows run it in Git Bash, WSL or through GitHub Actions.

```bash
cd frontend
npm ci
npm run typecheck        # TypeScript check
npm test                 # Vitest: 21 files, 70 tests
```

Build the web export and the Android debug APK:

```bash
cd frontend
npm run build:capacitor  # static export to frontend/out
npx cap sync android
cd android
./gradlew assembleDebug
# APK: frontend/android/app/build/outputs/apk/debug/app-debug.apk
```

Or run the **Build APK** workflow on GitHub Actions (manual dispatch). It runs typecheck, tests, the static build, Capacitor sync and Gradle, then uploads the artifact `moodtracer-debug-apk`.

To bump the app version, update `APP_VERSION` in `frontend/src/components/layout/AppShell.tsx`, the version text in `frontend/src/app/settings/page.tsx`, `versionName`/`versionCode` in `frontend/android/app/build.gradle`, and the version notes in this README.

## Browser development (optional)

The same frontend can run in a browser. The page code calls `/api/*` on the same origin; `frontend/src/app/api/[...path]/route.ts` forwards those calls to a separate FastAPI backend at `API_URL` (default `http://127.0.0.1:8000`) and can add the `APP_ACCESS_TOKEN` header on the server.

```bash
cd frontend
npm install
npm run dev              # http://127.0.0.1:3000
```

The FastAPI backend and its PostgreSQL/SQLite setup are not part of this repository; the Android app does not need them. In browser mode, task endpoints (`/api/tasks`) depend on backend support that this repository does not include. `render.yaml` and `supabase/migrations/` are left from the original server deployment and are optional.

## Known limitations

- Single user, single device: there is no account, sync or sharing. Use JSON backup and import to move data.
- Entries are permanent by design: mood and productivity entries cannot be edited or deleted after saving. Only tasks can be changed or deleted.
- The APK is a debug build; an unsigned or debug APK may trigger a Play Protect warning on some phones.
- Automated checks cover unit and component tests, typecheck, static export and the CI Gradle build. On-device instrumented tests are not included.
- Very large task counts can make the yearly task chart labels tight on very narrow screens.
