# In-app updates (patch updates, no Play Store)

FocusFlow updates itself from the SSE APK website. When a new version is out, the app downloads a **small patch** (a few
percent of the full APK) instead of the whole file, rebuilds the new APK on the phone, and hands it to Android's installer.
Because the new APK has the same package name and signing key, Android keeps all of the app's data.

## What the user sees
1. The app checks shortly after it opens, and when it returns to the foreground (at most every 30 minutes).
2. Home shows a card: *Update available, only 4.2 MB to download instead of 36 MB*. Settings > App updates has the full screen.
3. With *Download updates automatically* on (the default), the download starts by itself on Wi-Fi. On mobile data the user taps Download.
4. When it is ready: *Install update*. The first time, Android asks to allow installs from FocusFlow ("Install unknown apps"), once.
5. Android shows its own install screen. After it, open the app again: same tasks, settings and sign-in.

## How it works
```
 release (git tag v3.2.0)                              the phone
 ┌───────────────────────────────┐   website API   ┌──────────────────────────────────────────┐
 │ GitHub Actions builds lite+full│ ──────────────▶ │ GET /api/updates/focusflow?edition=full…  │
 │ make-update.py makes patches   │                 │ ← latest version, full APK, patches       │
 │ from the last 3 releases and   │                 │ hash the installed APK, pick its patch    │
 │ CHECKS each one by rebuilding  │                 │ download patch ▸ check SHA-256            │
 │ the APK from it                │                 │ bspatch(installed APK, patch) ▸ new APK   │
 │ attaches .apk .patch .json     │                 │ check SHA-256 ▸ PackageInstaller          │
 └───────────────────────────────┘                 └──────────────────────────────────────────┘
```
- Patches are made with `bsdiff` (BSDIFF40). The phone reads the installed APK in place, so memory use stays small.
- **Every file is checked by SHA-256** (the patch, then the rebuilt APK). If anything fails, the app silently downloads the
  full APK instead, and that is checked the same way. A bad file is never installed.
- The patch only fits the exact APK it was made from. The app hashes its own installed APK and picks the matching patch.
  A phone that skipped several versions uses the older patch if one exists (the last 3 releases are covered), otherwise the full APK.
- Downloads resume if the connection drops (HTTP Range).

## Release steps
```bash
git tag -a v3.2.0 -m "What is new in this version (shown in the app)"
git push --tags
```
The workflow builds both editions, makes the patches, and publishes everything on the release:
`FocusFlow-v3.5.0-full.apk`, `...-full-from-<old>.patch`, `FocusFlow-update-full.json`. The app compares version names, so a rebuild of the same version is not offered.
The tag message becomes the *What is new* text in the app.

## Set-up (once)
1. **Website:** add the app on the SSE APK site with its GitHub repository (see the site's `docs/IN-APP-UPDATES.md`).
2. **App:** by default the app asks `https://sse-apk.vercel.app` for the app named `focusflow`. If your site address or slug differs, set
   repository **Variables** `UPDATE_URL` (for example `https://apk.example.com`) and `UPDATE_SLUG`, then build again.
3. **This version is the first that can update itself.** Install it by hand once (from the website). Every version after it updates in place.

## Limits to know about
- Android must confirm the install. The screen cannot be skipped for an app updating itself from the foreground.
- Patches need the same signing key as the installed app. Keep using the same keystore.
- The GitHub repository's releases must be public: the app downloads the files from GitHub.
- `bsdiff` needs about 10 times the file's size in memory on the build machine. That is fine for an APK of tens of megabytes. For apps of
  hundreds of megabytes up to 1 GB, a patch is still possible but needs a larger build machine, or a different patch method.
- The URL scheme is now `sse.world.focusflow`. Add `sse.world.focusflow:/oauth2redirect` to the SSE account OAuth client's allowed redirect addresses.
