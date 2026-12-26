# FocusFlow editions and plugins

One app in `core/`, built twice: **Full** (`sse.world.focusflow.full`) and **Lite** (`sse.world.focusflow.lite`).
Neither APK contains Accessibility code. Only Full lists, installs or talks to the plugins that use it.

| Folder | Package suffix | Lite | Full | What it holds |
|---|---|---|---|---|
| shield-plus | shield | no | yes | Accessibility: web and 18+ blocking, study exemption |
| reel-scroller | reels | no | yes | Accessibility: Shorts/Reels limit |
| time-lock | timelock | yes | yes | Switches on app time limits (the timing code is in the app) |
| widget | widget | yes | yes | Home screen widget |
| language | language | yes | yes | All languages except the built-in English and Hindi |
| sounds | sounds | yes | yes | Focus sounds |
| exam-wallpaper | wallpaper | yes | yes | Sets the countdown wallpaper |

All plugin packages start with `sse.world.focusflow.plugin.`.

Full shows only a setup screen until Shield+ is installed and switched on, so each Full release must include Shield+.
Before the first release, install the Shield+ APK from the Build Plugins run by hand.

## Bridge
Shield+ and Reel Scroller call the Full app's provider `sse.world.focusflow.full.bridge`.
The app reads or calls the other plugins at `<plugin package>.files`.
Everything needs the signature permission `sse.world.focusflow.permission.PLUGIN_BRIDGE` and the same signing key.
Install the app before any plugin, or Android will not grant the permission (reinstall the plugin to fix it).

## Build
    cd core && FOCUSFLOW_EDITION=full EXPO_PUBLIC_EDITION=full npx expo prebuild --platform android
    cd plugins && gradle assembleRelease      # Gradle 8.10, JDK 17, Android SDK 35

## Upgrading from 3.4.x
The package names are unchanged, so 3.5.0 updates Lite or Full in place when signed with the same key.
These stop until their plugin is installed: web and study blocking and the scroll limit (Full), app time limits,
sounds, other languages, and the home screen widget (add it again). The wallpaper stays but stops updating.

## Known limits
- Play Protect in India blocks browser, chat and file-manager installs of APKs that declare Accessibility.
- The app pauses a floating video when a session starts, but cannot close the window; Shield+ covers it.
