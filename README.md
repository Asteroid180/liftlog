# LiftLog

A no-nonsense gym tracker for Android. No ads, no accounts, no fluff.

- **Spreadsheet-style log**: each workout is a sheet. Tap **New workout** and a fresh one appears at the top, with past sessions stacked underneath.
- **Prev column**: shows what you lifted for each set last time. Tap it to copy those numbers into the row.
- **Templates**: on any sheet, tap ⋯ → *Save as template*, then start from it next time.
- **PRs**: a set that beats your best weight or estimated 1RM for that exercise is tagged **PR**.
- **Progress**: best set, estimated 1RM, and per-session history for each exercise.
- **Your data stays on your phone**: export a JSON backup or a CSV file for Excel from Settings.

## Getting the app onto your phone

Every push to `main` builds the app on GitHub Actions and publishes it as a release.

**Direct download (always the newest build):**
https://github.com/Asteroid180/liftlog/releases/latest/download/LiftLog.apk

Open the APK on your phone. The first time, Android asks you to allow installs from Chrome. New builds install over the old one and keep your data, because test builds are signed with a fixed test key (`android/app/liftlog-test.keystore`). That key isn't secret and is only for sideloading. **It is not the Play Store key.**

## Web version (iPhone, or any browser)

Every push to `main` also publishes the web version to GitHub Pages:
https://asteroid180.github.io/liftlog/

On an iPhone, open it in Safari, tap Share, then **Add to Home Screen**. It opens full-screen like an app. Data is stored on that device only.

## Development

```bash
npm install
npm run dev        # run in a browser at phone size
npm test           # logic tests
npm run build && npx cap sync android
```

Tech: React + Vite, wrapped as a native Android app with Capacitor.

## Releasing to Google Play

For release builds, add these repository secrets (Settings → Secrets and variables → Actions). The workflow will then also produce a signed `app-release.aab` to upload to Play Console.

| Secret | What it is |
|---|---|
| `KEYSTORE_BASE64` | your upload keystore, base64-encoded (`base64 -w0 release.jks`) |
| `KEYSTORE_PASSWORD` | keystore password |
| `KEY_ALIAS` | key alias |
| `KEY_PASSWORD` | key password |

Keep the keystore file and its passwords safe. Every future update has to be signed with the same key.

The version code increments automatically with each build (it's the GitHub run number).
