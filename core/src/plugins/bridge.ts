import { useEffect, useState } from 'react';
import { FocusGuard, type PluginStatus } from '../../modules/focus-guard';
import { PLUGIN_MANIFEST_URL, type PluginId, type PluginRelease } from './registry';

/** Installed plugins, re-read every few seconds so the screen follows installs and settings changes. */
export function usePlugins(): Partial<Record<PluginId, PluginStatus>> {
  const read = () => FocusGuard.getPlugins();
  const [list, setList] = useState<PluginStatus[]>(read);
  useEffect(() => {
    const id = setInterval(() => {
      const next = read();
      setList((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    }, 2000);
    return () => clearInterval(id);
  }, []);
  return Object.fromEntries(list.map((p) => [p.id, p]));
}

export async function fetchReleases(): Promise<PluginRelease[]> {
  if (!PLUGIN_MANIFEST_URL) throw new Error('This build has no plugin download address.');
  const r = await fetch(PLUGIN_MANIFEST_URL, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`The download server answered ${r.status}.`);
  const body = await r.json();
  return Array.isArray(body?.plugins) ? body.plugins : [];
}

export const installPlugin = (r: PluginRelease) =>
  FocusGuard.installPlugin(JSON.stringify({ packageName: r.packageName, url: r.url, size: r.size, sha256: r.sha256 }));
