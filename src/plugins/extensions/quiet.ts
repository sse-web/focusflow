import { definePlugin } from '../engine';

export default definePlugin({
  id: 'quiet', kind: 'apk', name: 'Quiet Inbox', icon: 'notifications-off', order: 30, category: 'focus',
  packageName: 'sse.world.focusflow.plugin.quiet',
});
