import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'sounds', kind: 'download', name: 'Focus Sounds', icon: 'pulse', order: 50, category: 'focus',
  slots: { 'focus.beforeStart': view(() => require('../slots/Focus').ChimeChip) },
  hooks: {
    onMount: () => require('../../sounds').startSoundSync(),
    onSessionEnd: ({ completed }) => { if (completed) require('../../extras/runtime').playChime(); },
  },
});
