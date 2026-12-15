# FocusFlow (React Native + Expo)

TypeScript, React Navigation, Zustand (saved on the phone with AsyncStorage).

## Steps
| Step | Adds |
|---|---|
| 1 (this) | Project, light/dark theme, navigation, full Task List |
| 2 (done) | Focus timer, task linking, automatic time logging, notifications, sessions |
| 3 (done) | Native Android module (Kotlin) that blocks apps: usage access + overlay, schedules, strict mode |
| 4 (done) | Home dashboard, Analytics, streaks, daily goal |
| 5 | SSE sign-in (via the token proxy), app icon, signed release builds |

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
