import type { BlockEvent } from './insights';
import { addDaysTo, mondayOf } from './plan';
import { avgRating, dayMinutes, sessionDay, streakDays } from './stats';
import type { Session, Task } from './types';
import { toDateStr } from './util/date';

export interface Report {
  from: string; to: string;
  minutes: number; prevMinutes: number; sessions: number;
  bestDay: { day: string; minutes: number } | null;
  avgRating: number | null; tasksDone: number; streak: number; blocked: number;
  days: { day: string; label: string; minutes: number }[];
  subjects: { name: string; minutes: number }[];
  goals: { subject: string; goal: number; done: number }[];
}

/** The week from Monday to Sunday that contains `today`. */
export function buildReport(sessions: Session[], tasks: Task[], goals: Record<string, number>, events: BlockEvent[], today: string): Report {
  const from = mondayOf(today), to = addDaysTo(from, 6);
  const prevFrom = addDaysTo(from, -7), prevTo = addDaysTo(from, -1);
  const inWeek = sessions.filter((s) => { const d = sessionDay(s); return d >= from && d <= to; });
  const prev = sessions.filter((s) => { const d = sessionDay(s); return d >= prevFrom && d <= prevTo; });
  const perDay = dayMinutes(inWeek);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDaysTo(from, i);
    return { day, label: new Date(day + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' }), minutes: perDay.get(day) ?? 0 };
  });
  const best = days.reduce((a, d) => (d.minutes > a.minutes ? d : a), days[0]);
  const subj = new Map<string, number>();
  inWeek.forEach((s) => subj.set(s.subjectTag ?? 'No task', (subj.get(s.subjectTag ?? 'No task') ?? 0) + s.minutes));
  const startMs = new Date(from + 'T00:00:00').getTime(), endMs = new Date(addDaysTo(to, 1) + 'T00:00:00').getTime();
  return {
    from, to,
    minutes: inWeek.reduce((a, s) => a + s.minutes, 0), prevMinutes: prev.reduce((a, s) => a + s.minutes, 0), sessions: inWeek.length,
    bestDay: best.minutes > 0 ? { day: best.day, minutes: best.minutes } : null,
    avgRating: avgRating(inWeek), streak: streakDays(sessions, today),
    tasksDone: tasks.filter((t) => t.isCompleted && t.completedAt && t.completedAt >= startMs && t.completedAt < endMs).length,
    blocked: events.filter((e) => e.t >= startMs && e.t < endMs).length,
    days,
    subjects: [...subj.entries()].map(([name, minutes]) => ({ name, minutes })).sort((a, b) => b.minutes - a.minutes),
    goals: Object.entries(goals).map(([subject, goal]) => ({ subject, goal, done: subj.get(subject) ?? 0 })),
  };
}

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
export { toDateStr };
