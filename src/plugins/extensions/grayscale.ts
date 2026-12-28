import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'grayscale', kind: 'app', name: 'Grayscale Focus', icon: 'contrast', order: 60, category: 'focus',
  page: view(() => require('../../extras/Tools').GrayscaleSheet),
  hooks: {
    onMount: () => require('../../extras/runtime').startGrayscale(),
    onSessionStart: () => require('../../extras/runtime').grayscale(true),
    onSessionEnd: () => require('../../extras/runtime').grayscale(false),
  },
});
