import { useEffect, useState } from 'react';
import { FocusGuard, type PluginStatus } from '../../modules/focus-guard';
import { UPDATE_BASE, UPDATE_SLUG } from '../updates';
import { PLUGIN_MANIFEST_URL, type PluginId, type PluginRelease } from './registry';

type Status = Partial<Record<PluginId, PluginStatus>>;
const readStatus = (): Status => Object.fromEntries(FocusGuard.getPlugins().map((p) => [p.id, p]));
let current: Status = {};
let poll: ReturnType<typeof setInterval> | null = null;
const watchers = new Set<(s: Status) => void>();

function refreshStatus(): void {
  const next = readStatus();
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  watchers.forEach((w) => w(next));
}

/** Installed companion apps. Every screen and slot shares one check every two seconds. */
export function usePlugins(): Status {
  const [status, setStatus] = useState<Status>(() => (poll ? current : (current = readStatus())));
  useEffect(() => {
    watchers.add(setStatus);
    if (!poll) poll = setInterval(refreshStatus, 2000);
    setStatus(current);
    return () => { watchers.delete(setStatus); if (!watchers.size && poll) { clearInterval(poll); poll = null; } };
  }, []);
  return status;
}

async function pluginList(url: string): Promise<PluginRelease[]> {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`The download server answered ${r.status}.`);
  const body = await r.json();
  return Array.isArray(body?.plugins) ? body.plugins : [];
}

/** Asks the download website first, then the release itself if the website can't answer. */
export async function fetchReleases(): Promise<PluginRelease[]> {
  try {
    const list = await pluginList(`${UPDATE_BASE}/api/plugins/${encodeURIComponent(UPDATE_SLUG)}`);
    if (list.length) return list;
  } catch (e) {
    if (!PLUGIN_MANIFEST_URL) throw e;
  }
  return PLUGIN_MANIFEST_URL ? pluginList(PLUGIN_MANIFEST_URL) : [];
}

export const installPlugin = (r: PluginRelease) =>
  FocusGuard.installPlugin(JSON.stringify({ packageName: r.packageName, url: r.url, size: r.size, sha256: r.sha256 }));
