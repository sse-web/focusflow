import type { Session, Task } from './types';
import { toDateStr } from './util/date';

export const sessionDay = (s: Session) => toDateStr(new Date(s.startedAt));
export const minutesOn = (sessions: Session[], day: string) => sessions.reduce((a, s) => (sessionDay(s) === day ? a + s.minutes : a), 0);
export const fmtDuration = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`;

/** Consecutive days with at least one focus session, ending today (or yesterday if nothing yet today). */
export function streakDays(sessions: Session[], today: string): number {
  const days = new Set(sessions.map(sessionDay));
  const d = new Date(today + 'T00:00:00');
  if (!days.has(toDateStr(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(toDateStr(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function lastDays(sessions: Session[], today: string, n = 7) {
  const out: { day: string; label: string; minutes: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today + 'T00:00:00');
    d.setDate(d.getDate() - i);
    const day = toDateStr(d);
    out.push({ day, label: d.toLocaleDateString(undefined, { weekday: 'short' }), minutes: minutesOn(sessions, day) });
  }
  return out;
}

/** Focus minutes and completed tasks per subject. Sessions keep their subject even if the task is later deleted. */
export function bySubject(sessions: Session[], tasks: Task[]) {
  const m = new Map<string, { name: string; minutes: number; done: number }>();
  const row = (name: string) => { if (!m.has(name)) m.set(name, { name, minutes: 0, done: 0 }); return m.get(name)!; };
  sessions.forEach((s) => { row(s.subjectTag ?? 'No task').minutes += s.minutes; });
  tasks.filter((t) => t.isCompleted).forEach((t) => { row(t.subjectTag).done += 1; });
  return [...m.values()].sort((a, b) => b.minutes - a.minutes);
}

export const doneOn = (tasks: Task[], day: string) =>
  tasks.filter((t) => t.isCompleted && t.completedAt && toDateStr(new Date(t.completedAt)) === day).length;
export const doneSince = (tasks: Task[], ms: number) => tasks.filter((t) => t.isCompleted && (t.completedAt ?? 0) > ms).length;

/** Average of the 1 to 5 focus ratings the user gave, or null if there are none. */
export function avgRating(sessions: Session[]): number | null {
  const r = sessions.filter((s) => typeof s.rating === 'number').map((s) => s.rating as number);
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null;
}

/** Focus minutes for every day that has a session. */
export function dayMinutes(sessions: Session[]): Map<string, number> {
  const m = new Map<string, number>();
  sessions.forEach((s) => { const d = sessionDay(s); m.set(d, (m.get(d) ?? 0) + s.minutes); });
  return m;
}
