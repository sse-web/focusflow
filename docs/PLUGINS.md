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

## The slot system

Each plugin is one file in `src/plugins/extensions/`, listed in `extensions/index.ts`. Screens only draw
`<PluginSlot name="…" />`; they never ask about a particular plugin.

```ts
export default definePlugin({
  id: 'habits', kind: 'app', name: 'Daily Routine', icon: 'checkbox', order: 30,
  slots: { 'home.cards': view(() => require('../slots/Home').HabitsCard) },
  page: view(() => require('../../extras/Study').HabitsSheet),
  hooks: { onMount: () => () => {}, onSessionStart: () => {}, onSessionEnd: () => {} },
});
```

A plugin with `page` or `onOpen` gets its row in More automatically. A plugin that fails to draw disappears
without taking the screen with it. Lite never resolves `apk` plugins.

| Screen | Slots |
|---|---|
| Home | `home.header`, `home.quickActions`, `home.cards`, `home.footer` |
| Tasks | `tasks.header`, `tasks.footer`, `task.actions` |
| Focus | `focus.header`, `focus.beforeStart`, `focus.active`, `focus.controls` (replaces the buttons), `focus.footer` |
| Shield | `shield.header`, `shield.sections`, `shield.footer` |
| Analytics | `analytics.header`, `analytics.cards`, `analytics.footer` |
| More, Settings, Report, Exams | `more.header`, `more.rows`, `more.footer`, `settings.rows`, `report.sections`, `exams.actions` |
| Whole app | `focus.overlay`, `global.overlays` |

Components receive the slot's `ctx` as props: `shield.sections` gets `locked`, `task.actions` gets `task`, `exams.actions` gets `examId`.

To add a new plugin you also add its id to `PluginId` in `engine.ts` (and to `BuiltinId` if it is a switch) and a
`hub.<id>` description to `locales/en.json`.
