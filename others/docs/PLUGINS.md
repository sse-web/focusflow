# FocusFlow plugins

| Folder | Package | Restricted permission |
|---|---|---|
| plugins/shield-plus | sse.world.focusflow.plugin.shield | Accessibility |
| plugins/reel-scroller | sse.world.focusflow.plugin.reels | Accessibility |
| plugins/exam-wallpaper | sse.world.focusflow.plugin.wallpaper | SET_WALLPAPER |

## Bridge
Plugins call Core's provider `content://sse.world.focusflow.bridge`: `config`, `blocked`, `hint`, `record`, `study`, `scrolls`,
and the file `wallpaper-image`. Core calls the wallpaper plugin's provider: `set`, `refresh`, `clear`.
Both need the signature permission `sse.world.focusflow.permission.PLUGIN_BRIDGE`, and both ends check the signing key.
Install Core before any plugin, or Android will not grant the permission (reinstall the plugin to fix it).

## Build
    cd plugins && gradle assembleRelease      # Gradle 8.10, JDK 17, Android SDK 35
Debug-signed plugins only work with a Core signed by the same debug key.

## Moving from 3.4.x (Lite or Full)
The package name is new, so 3.5.0 installs beside the old app and cannot update it. Data moves only through cloud sync
(shield rules are not synced). Uninstall the old app afterwards, or both will block.

## Known limits
- Play Protect in India blocks browser, chat and file-manager installs of APKs that declare Accessibility.
- Core pauses a floating video when a session starts, but cannot close the window; Shield+ covers it.
- With Accessibility off or a plugin removed, its features stop. Strict mode disables Remove in the app.
