import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'focusmodes', kind: 'app', name: 'Focus Modes', icon: 'timer', order: 20,
  slots: {
    'focus.beforeStart': view(() => require('../slots/Focus').ModeBar),
    'focus.active': view(() => require('../slots/Focus').ModePill),
    'focus.controls': view(() => require('../slots/Focus').ZenControls),
    'focus.overlay': view(() => require('../slots/Focus').Overlays),
  },
  replaces: { 'focus.controls': () => require('../slots/Focus').useZen() },
  page: view(() => require('../../extras/Tools').FocusModesSheet),
  hooks: { onMount: () => require('../../extras/runtime').startFocusModes() },
});
