import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'timelock', kind: 'app', name: 'App Time Lock', icon: 'hourglass',
  order: 80, category: 'focus',
  page: view(() => require('../slots/Home').TimeLockPage),
});
