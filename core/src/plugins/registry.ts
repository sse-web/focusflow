/** The official plugins. The release workflow publishes FocusFlow-plugins.json with the current files. */
import { isFull } from '../edition';

export type PluginId = 'shield' | 'reels' | 'wallpaper' | 'timelock' | 'widget' | 'language' | 'sounds';
export interface PluginInfo {
  id: PluginId; packageName: string; name: string; fullOnly?: boolean;
  descKey: `hub.${PluginId}`; permKey: 'hub.perm.access' | 'hub.perm.wallpaper' | 'hub.perm.none';
}
export interface PluginRelease { id: PluginId; packageName: string; version: string; size: number; sha256: string; url: string; minCoreVersion: string }

const ALL: PluginInfo[] = [
  { id: 'shield', packageName: 'sse.world.focusflow.plugin.shield', name: 'Shield+', descKey: 'hub.shield', permKey: 'hub.perm.access', fullOnly: true },
  { id: 'reels', packageName: 'sse.world.focusflow.plugin.reels', name: 'Reel Scroller', descKey: 'hub.reels', permKey: 'hub.perm.access', fullOnly: true },
  { id: 'timelock', packageName: 'sse.world.focusflow.plugin.timelock', name: 'App Time Lock', descKey: 'hub.timelock', permKey: 'hub.perm.none' },
  { id: 'widget', packageName: 'sse.world.focusflow.plugin.widget', name: 'Home Widget', descKey: 'hub.widget', permKey: 'hub.perm.none' },
  { id: 'wallpaper', packageName: 'sse.world.focusflow.plugin.wallpaper', name: 'Exam Wallpaper', descKey: 'hub.wallpaper', permKey: 'hub.perm.wallpaper' },
  { id: 'language', packageName: 'sse.world.focusflow.plugin.language', name: 'Languages', descKey: 'hub.language', permKey: 'hub.perm.none' },
  { id: 'sounds', packageName: 'sse.world.focusflow.plugin.sounds', name: 'Focus Sounds', descKey: 'hub.sounds', permKey: 'hub.perm.none' },
];

/** What the Plugins screen of this edition lists. */
export const PLUGINS = ALL.filter((p) => isFull || !p.fullOnly);

export const PLUGIN_MANIFEST_URL = process.env.EXPO_PUBLIC_PLUGINS_URL || '';
