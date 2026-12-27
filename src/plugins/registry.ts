import { isFull } from '../edition';
import { allowed, type PluginExtension, type PluginId } from './engine';
import { EXTENSIONS } from './extensions';

export type { PluginId };
export type PluginInfo = PluginExtension;
export interface PluginRelease { id: PluginId; packageName: string; version: string; size: number; sha256: string; url: string; minCoreVersion: string }

/** What this edition lists. Lite has no companion apps at all. */
export const PLUGINS = EXTENSIONS.filter((p) => allowed(p, isFull));
export const byId = (id: string) => PLUGINS.find((p) => p.id === id);

export const PLUGIN_MANIFEST_URL = process.env.EXPO_PUBLIC_PLUGINS_URL || '';
