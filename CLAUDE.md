# LiftLog: notes for working on this project

Alex's personal gym tracker for Android, with a web version for iPhone and browsers. It's built with Claude. Alex isn't a developer, so explain things in plain terms and do the git/GitHub work for him.

## How it ships
- **Android APK:** `.github/workflows/android.yml` builds on every push to `main` and publishes a GitHub Release. Direct link: https://github.com/Asteroid180/liftlog/releases/latest/download/LiftLog.apk
  - Test builds are signed with `android/app/liftlog-test.keystore`, a fixed key that isn't secret, so updates install over the previous version. Don't change it, or Alex's installed app won't update.
  - `VERSION_CODE` = GitHub run number.
  - The Play Store release bundle (.aab) only builds once the `KEYSTORE_*` secrets exist (see README). That key must stay secret.
- **Web (iPhone/browser):** `.github/workflows/pages.yml` deploys `dist/` to https://asteroid180.github.io/liftlog/. The repo is public for this.
- **Quick previews:** `npm run build:preview` builds a single-file `preview/index.html` (vite-plugin-singlefile). Publish it to Alex's claude.ai artifact "LiftLog" (slug `905c3b5e-83f5-49bd-a3c3-59768ff172a3`) so he can check changes before pushing. Alex likes to iterate in the preview first.

## Stack
React + Vite, wrapped as Android by Capacitor 9. The Capacitor CLI needs **Node 24+**; CI uses Node 24. The config is in `capacitor.config.json`, not TS: the project has no TypeScript.
- `src/logic.js`: pure data helpers (e1RM, PRs, stats, CSV, sample data, migrations via `normalizeState`). Tested in `test/logic.test.js` (`npm test`).
- `src/platform.js`: storage (localStorage key `liftlog.state.v1`), share/export, haptics, Android back button.
- `src/dialog.jsx`: in-app confirm/prompt/alert. Never use `window.confirm/prompt/alert`: the artifact sandbox blocks them.
- Screens: `App.jsx` (Log feed + modals), `Sheet.jsx` (spreadsheet table), `Progress.jsx` + `Chart.jsx`, `Library.jsx` (Workouts / Exercises tab) + `Exercises.jsx`, `TemplateEditor.jsx`, `Calendar.jsx`, `Settings.jsx`.

## Data model (keep backwards-compatible: Alex has real data on his phone)
`{ v, exercises[{id,name}], workouts[{id,date,title,finished,logId,items[{id,exId,sets[{id,kg,reps}]}]}], templates[{id,name,items[{exId,sets}]}], logs[{id,name}], currentLogId, settings{shareHistory} }`
- Dates are local-time ISO strings without a Z.
- Any change in data shape needs a migration in `normalizeState`.

## Product decisions Alex made
- The Log tab is a scrolling feed of spreadsheet-style workout sheets, newest at the top. Each editable sheet has a Prev column showing last session's numbers.
- Two start buttons: **+ Blank workout** and **Saved workout ▾** (a dropdown). "Templates" are called **saved workouts** in the UI.
- Always write **Log** with a capital L (New Log, All Logs…).
- Multiple Logs. The "Carry history between Logs" setting (default on) controls whether Prev and PRs look across Logs.
- Bottom tabs: Log · Progress · Workouts / Exercises · Settings.
- Units are kg. Weights display up to 2 dp, estimates (e1RM) to 1 dp. The theme is dark and minimal, with accent `#c6f432`.
- An exercise can only be deleted if it has never been logged. Archive/merge options were suggested but haven't been built yet.
- Erase all data asks for confirmation twice.
- Ideas Alex may want later: Play Store release (needs 12 testers for 14 days on a personal account), an iOS app (needs the $99/yr Apple Developer Program + TestFlight), exercise archive/merge.
