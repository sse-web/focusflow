/** The official plugins. The release workflow publishes FocusFlow-plugins.json with the current files. */
export type PluginId = 'shield' | 'reels' | 'wallpaper';
export interface PluginInfo { id: PluginId; packageName: string; name: string; descKey: 'hub.shield' | 'hub.reels' | 'hub.wallpaper'; permKey: 'hub.perm.access' | 'hub.perm.wallpaper' }
export interface PluginRelease { id: PluginId; packageName: string; version: string; size: number; sha256: string; url: string; minCoreVersion: string }

export const PLUGINS: PluginInfo[] = [
  { id: 'shield', packageName: 'sse.world.focusflow.plugin.shield', name: 'Shield+', descKey: 'hub.shield', permKey: 'hub.perm.access' },
  { id: 'reels', packageName: 'sse.world.focusflow.plugin.reels', name: 'Reel Scroller', descKey: 'hub.reels', permKey: 'hub.perm.access' },
  { id: 'wallpaper', packageName: 'sse.world.focusflow.plugin.wallpaper', name: 'Exam Wallpaper', descKey: 'hub.wallpaper', permKey: 'hub.perm.wallpaper' },
];

export const PLUGIN_MANIFEST_URL = process.env.EXPO_PUBLIC_PLUGINS_URL || '';
