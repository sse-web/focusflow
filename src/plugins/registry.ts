import { isFull } from '../edition';

/** 'app' plugins are switches for code inside FocusFlow, 'download' plugins are files, 'apk' plugins are companion apps. */
export type PluginId = 'timelock' | 'widget' | 'wallpaper' | 'focusmodes' | 'syllabus' | 'habits' | 'revision' | 'rooms' | 'parking' | 'pickups' | 'export' | 'themes' | 'grayscale' | 'quiet' | 'languages' | 'sounds' | 'shield' | 'reels';
export interface PluginInfo { id: PluginId; kind: 'app' | 'download' | 'apk'; name: string; packageName?: string }
export interface PluginRelease { id: PluginId; packageName: string; version: string; size: number; sha256: string; url: string; minCoreVersion: string }

const ALL: PluginInfo[] = [
  { id: 'timelock', kind: 'app', name: 'App Time Lock' },
  { id: 'widget', kind: 'app', name: 'Home Widget' },
  { id: 'wallpaper', kind: 'app', name: 'Exam Wallpaper' },
  { id: 'focusmodes', kind: 'app', name: 'Focus Modes' },
  { id: 'syllabus', kind: 'app', name: 'Syllabus Tracker' },
  { id: 'habits', kind: 'app', name: 'Daily Routine' },
  { id: 'revision', kind: 'app', name: 'Revision' },
  { id: 'rooms', kind: 'app', name: 'Study Room' },
  { id: 'parking', kind: 'app', name: 'Parking Lot' },
  { id: 'pickups', kind: 'app', name: 'Phone Use' },
  { id: 'export', kind: 'app', name: 'Export' },
  { id: 'themes', kind: 'app', name: 'Themes' },
  { id: 'grayscale', kind: 'app', name: 'Grayscale Focus' },
  { id: 'languages', kind: 'download', name: 'Languages' },
  { id: 'sounds', kind: 'download', name: 'Focus Sounds' },
  { id: 'shield', kind: 'apk', name: 'Shield+', packageName: 'sse.world.focusflow.plugin.shield' },
  { id: 'quiet', kind: 'apk', name: 'Quiet Inbox', packageName: 'sse.world.focusflow.plugin.quiet' },
  { id: 'reels', kind: 'apk', name: 'Reel Scroller', packageName: 'sse.world.focusflow.plugin.reels' },
];

/** What the Plugins screen of this edition lists. Lite has no companion apps at all. */
export const PLUGINS = ALL.filter((p) => isFull || p.kind !== 'apk');

export const PLUGIN_MANIFEST_URL = process.env.EXPO_PUBLIC_PLUGINS_URL || '';
