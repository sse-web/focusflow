# FocusFlow (Android) — build in steps

Open the folder in **Android Studio (Koala or newer)**, let Gradle sync, press Run.
Each step is a zip: unzip it **over** the previous project (new files are added, a few are replaced).

| Step | Adds |
|---|---|
| 1 (done) | Project, theme (light/dark), Room database, full Task List, bottom navigation |
| 2 (done) | Focus timer as a foreground service, task selector, automatic time logging, notifications |
| 3 (done) | App blocking engine: permissions onboarding, AccessibilityService, full-screen block overlay, blocklist (YouTube Shorts, Facebook, Instagram, TikTok…), lock-everything-except-allowlist during focus |
| 4 (done) | Analytics, Home dashboard, schedules, strict mode, streaks and goals |
| 5 (done) | Sign-in (SSO) and cloud sync |

## Build on GitHub (Actions)
The workflow `.github/workflows/android.yml` runs on every push to `main`, on pull requests, on tags like `v1.0.0`, and by hand (Actions > Android CI > Run workflow).

**Always:** builds a debug APK and uploads it as the artifact `focusflow-debug-apk`.

**Repository variables** (Settings > Secrets and variables > Actions > Variables): `SSE_CLIENT_ID`, `TOKEN_PROXY_URL`. Optional if they are already in `gradle.properties`.

**Signed release (optional):** create a key once, then add four repository *secrets*.
```
keytool -genkeypair -v -keystore release.jks -alias focusflow -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 release.jks        # macOS: base64 -i release.jks
```
Secrets: `KEYSTORE_BASE64` (the base64 output), `KEYSTORE_PASSWORD`, `KEY_ALIAS` (focusflow), `KEY_PASSWORD`.
With these set the workflow also builds a signed APK and an AAB (for Google Play) as the artifact `focusflow-release`.
Keep `release.jks` and its passwords somewhere safe: you cannot update a published app without them. Never commit them.

**Releasing:** `git tag v1.0.0 && git push origin v1.0.0` builds the app and attaches the files to a GitHub Release.
The version name comes from the tag; the version code is the workflow run number.

## Two builds
| File | Needs | Notes |
|---|---|---|
| `app-lite-release.apk` | Usage access + display over other apps | **Install this one.** No Accessibility permission, so Play Protect is much less likely to block it. No YouTube Shorts detection. |
| `app-full-release.apk` | Accessibility service | Adds YouTube Shorts detection. Play Protect may block it when sideloaded. |

Both are signed with the same key. Upload one `.aab` to Google Play (the Full build needs Google's accessibility approval; Lite does not).

## Make a release
`git tag v1.0.0 && git push origin v1.0.0` (or GitHub > Releases > Draft a new release > create tag `v1.0.0` > Publish).
The workflow builds both versions and attaches the signed APKs and AABs to that release.
