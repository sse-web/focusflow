import { isFull } from '../edition';

/** 'app' plugins are switches for code inside FocusFlow, 'download' plugins are files, 'apk' plugins are companion apps. */
export type PluginId = 'timelock' | 'widget' | 'wallpaper' | 'languages' | 'sounds' | 'shield' | 'reels';
export interface PluginInfo { id: PluginId; kind: 'app' | 'download' | 'apk'; name: string; packageName?: string }
export interface PluginRelease { id: PluginId; packageName: string; version: string; size: number; sha256: string; url: string; minCoreVersion: string }

const ALL: PluginInfo[] = [
  { id: 'timelock', kind: 'app', name: 'App Time Lock' },
  { id: 'widget', kind: 'app', name: 'Home Widget' },
  { id: 'wallpaper', kind: 'app', name: 'Exam Wallpaper' },
  { id: 'languages', kind: 'download', name: 'Languages' },
  { id: 'sounds', kind: 'download', name: 'Focus Sounds' },
  { id: 'shield', kind: 'apk', name: 'Shield+', packageName: 'sse.world.focusflow.plugin.shield' },
  { id: 'reels', kind: 'apk', name: 'Reel Scroller', packageName: 'sse.world.focusflow.plugin.reels' },
];

/** What the Plugins screen of this edition lists. Lite has no companion apps at all. */
export const PLUGINS = ALL.filter((p) => isFull || p.kind !== 'apk');

export const PLUGIN_MANIFEST_URL = process.env.EXPO_PUBLIC_PLUGINS_URL || '';
