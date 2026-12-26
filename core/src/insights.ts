import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { FocusGuard } from '../modules/focus-guard';

export interface BlockEvent { p: string; l: string; t: number }

/** The block events the native guard recorded (the last 600), refreshed while the screen is open. */
export function useBlockEvents(): BlockEvent[] {
  const [events, setEvents] = useState<BlockEvent[]>([]);
  useEffect(() => {
    const load = () => {
      const next = FocusGuard.getBlockEvents();
      setEvents((prev) => (prev.length === next.length && prev[prev.length - 1]?.t === next[next.length - 1]?.t ? prev : next));
    };
    load();
    const id = setInterval(load, 5000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') load(); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);
  return events;
}

export interface Summary {
  total: number;
  apps: { pkg: string; label: string; count: number }[];
  byHour: number[];                       // 24 counts
  byDay: { label: string; count: number }[]; // last 7 days, oldest first
  peakHour: number | null;
}

export function summarize(events: BlockEvent[], now = Date.now(), days = 7): Summary {
  const from = now - days * 86400000;
  const recent = events.filter((e) => e.t >= from);
  const apps = new Map<string, { pkg: string; label: string; count: number }>();
  const byHour = new Array<number>(24).fill(0);
  recent.forEach((e) => {
    const a = apps.get(e.p) ?? { pkg: e.p, label: e.l || e.p, count: 0 };
    a.count++; apps.set(e.p, a);
    byHour[new Date(e.t).getHours()]++;
  });
  const byDay: Summary['byDay'] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    const end = d.getTime() + 86400000;
    byDay.push({ label: d.toLocaleDateString(undefined, { weekday: 'short' }), count: recent.filter((e) => e.t >= d.getTime() && e.t < end).length });
  }
  const max = Math.max(...byHour);
  return { total: recent.length, apps: [...apps.values()].sort((a, b) => b.count - a.count), byHour, byDay, peakHour: max > 0 ? byHour.indexOf(max) : null };
}

export const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
