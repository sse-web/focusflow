import { definePlugin, view } from '../engine';

export default definePlugin({
  id: 'reels', kind: 'apk', name: 'Reel Scroller', icon: 'film', order: 20,
  packageName: 'sse.world.focusflow.plugin.reels',
  slots: { 'shield.sections': view(() => require('../../components/ScrollLimitCard').default) },
});
