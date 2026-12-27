# FocusFlow plugins

| Plugin | How it ships | Editions |
|---|---|---|
| App Time Lock, Home Widget, Exam Wallpaper, Focus Modes, Syllabus, Daily Routine, Revision, Study Room, Parking Lot, Phone Use, Export, Themes, Grayscale | Switch for code inside the app | Lite and Full |
| Languages, Focus Sounds (with binaural, lo-fi and chime) | Downloaded into the app | Lite and Full |
| Study word, formula/card and wallpaper packs | `packs/index.json` | on their own screens |
| Shield+ (includes the search-word blocker), Reel Scroller, Quiet Inbox | Companion APKs | Full only |

The app and its companion APKs share one signing key. Companion apps talk to `content://sse.world.focusflow.full.bridge`.
Grayscale needs `adb shell pm grant <package> android.permission.WRITE_SECURE_SETTINGS`.
After changing a locale or sound run `python3 scripts/gen-packs-index.py`.
