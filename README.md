# LiftLog

A no-nonsense gym tracker for Android. No ads, no accounts, no fluff.

- **Spreadsheet-style log**: each workout is a sheet. Tap **New workout** and a fresh one appears at the top, with past sessions stacked underneath.
- **Prev column**: shows what you lifted for each set last time. Tap it to copy those numbers into the row.
- **Templates**: on any sheet, tap ⋯ → *Save as template*, then start from it next time.
- **PRs**: a set that beats your best weight or estimated 1RM for that exercise is tagged **PR**.
- **Progress**: best set, estimated 1RM, and per-session history for each exercise.
- **Your data stays on your phone**: export a JSON backup or a CSV file for Excel from Settings.

## Getting the app onto your phone

Every push to `main` builds the app on GitHub Actions.

1. Open the **Actions** tab, click the latest *Build Android* run, and download the **LiftLog-debug-apk** artifact (a zip containing `app-debug.apk`).
2. Open the APK on your phone. Android will ask you to allow installs from that source the first time.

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
