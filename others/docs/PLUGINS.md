# FocusFlow editions and plugins

One app in `core/`, built twice: **Full** (`sse.world.focusflow.full`) and **Lite** (`sse.world.focusflow.lite`).

| Plugin | How it ships | Lite | Full |
|---|---|---|---|
| App Time Lock, Home Widget, Exam Wallpaper | Switch for code inside the app | yes | yes |
| Languages (all but English and Hindi), Focus Sounds | Files downloaded into the app | yes | yes |
| Shield+, Reel Scroller | Companion APKs (need Accessibility) | no | yes |

## Downloads
`others/packs/index.json` lists themes, study words and, under `files`, every language and sound with its SHA-256.
After changing a locale or a sound run `python3 others/scripts/gen-packs-index.py`, or the app rejects the file.
The files are read from the default branch, so they must be public and pushed there.

## Bridge (Full only)
The companion apps call `content://sse.world.focusflow.full.bridge`. It needs the signature permission
`sse.world.focusflow.permission.PLUGIN_BRIDGE` and the same signing key. Install the app first.
Full shows a setup screen until Shield+ is installed and switched on, so each Full release must include Shield+.

## Upgrading from 3.4.x
The package names are unchanged. App timers, the countdown wallpaper and home screen widgets carry on.
Full users must install Shield+. A chosen language or sound is downloaded again when needed.

## Known limits
Play Protect in India blocks browser, chat and file-manager installs of APKs that declare Accessibility.
