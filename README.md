# FocusFlow (React Native + Expo)

TypeScript, React Navigation, Zustand (saved on the phone with AsyncStorage).

## Steps
| Step | Adds |
|---|---|
| 1 (this) | Project, light/dark theme, navigation, full Task List |
| 2 (done) | Focus timer, task linking, automatic time logging, notifications, sessions |
| 3 (done) | Native Android module (Kotlin) that blocks apps: usage access + overlay, schedules, strict mode |
| 4 (done) | Home dashboard, Analytics, streaks, daily goal |
| 5 (done) | SSE sign-in (via the token proxy), app icon, signed release builds |

## Build on GitHub
Push to `main`. **Actions > Expo Android** installs packages, aligns them to the Expo SDK, generates the Android project and builds an APK
(artifact `focusflow-apk`). This APK is signed with a debug key, which is fine for testing.

Steps 3 and later use custom native code, so the app can't run in Expo Go. Use the APK from the workflow, or a development build.

## Run locally (optional)
```
npm install --legacy-peer-deps
npx expo install --fix
npx expo run:android
```

## Sign-in, release and icons (Step 5)
**Repository variables** (GitHub > Settings > Secrets and variables > Actions > *Variables*): `SSE_CLIENT_ID`, `TOKEN_PROXY_URL` (the deployed token proxy, ending in `/api/token`).
The SSE client must list the redirect `sse.focusflow.app:/oauth2redirect`. Deploy `token-proxy/` from the Kotlin project once (it is unchanged); it keeps the client secret.

**Signing secrets** (the same four as before): `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`. With them, builds are signed with your key; without them, with a debug key.

**Release:** `git tag v1.0.0 && git push origin v1.0.0` builds a signed APK and AAB and attaches them to a GitHub Release.
The version name comes from the tag, the version code from the run number.
