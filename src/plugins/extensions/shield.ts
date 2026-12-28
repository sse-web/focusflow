import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'shield', kind: 'apk', name: 'Shield+', icon: 'shield-checkmark',
  order: 10, category: 'focus',
  packageName: 'sse.world.focusflow.plugin.shield',
  slots: { 'shield.sections': view(() => require('../slots/Shield').default) },
});
