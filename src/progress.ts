import { TIERS } from './badges';
import { examPlan, type Exam } from './plan';
import { dayMinutes, streakDays } from './stats';
import type { Session, Task } from './types';

/** Everything the achievements and levels are worked out from. */
export interface Ctx { sessions: Session[]; tasks: Task[]; exams: Exam[]; goalMinutes: number; today: string }

export interface Achievement { id: string; title: string; desc: string; icon: string; target: number; value: (c: Ctx) => number }

const totalMin = (c: Ctx) => c.sessions.reduce((a, s) => a + s.minutes, 0);
const hourOf = (s: Session) => new Date(s.startedAt).getHours();

/** The longest run of consecutive focus days ever. */
export function bestStreak(c: Ctx): number {
  const days = [...dayMinutes(c.sessions).entries()].filter(([, m]) => m > 0).map(([d]) => d).sort();
  let best = 0, run = 0, prev = 0;
  for (const d of days) {
    const t = new Date(d + 'T00:00:00').getTime();
    run = prev && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1;
    prev = t; best = Math.max(best, run);
  }
  return best;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 's1', title: 'First step', desc: 'Finish your first focus session', icon: 'leaf-outline', target: 1, value: (c) => c.sessions.length },
  { id: 's10', title: 'Getting going', desc: 'Log 10 focus sessions', icon: 'footsteps-outline', target: 10, value: (c) => c.sessions.length },
  { id: 's50', title: 'In the habit', desc: 'Log 50 focus sessions', icon: 'repeat-outline', target: 50, value: (c) => c.sessions.length },
  { id: 's100', title: 'Century', desc: 'Log 100 focus sessions', icon: 'ribbon-outline', target: 100, value: (c) => c.sessions.length },
  { id: 's250', title: 'Unstoppable', desc: 'Log 250 focus sessions', icon: 'trophy-outline', target: 250, value: (c) => c.sessions.length },
  { id: 'h10', title: '10 hours in', desc: 'Focus for 10 hours in total', icon: 'time-outline', target: 10, value: (c) => Math.floor(totalMin(c) / 60) },
  { id: 'h50', title: '50 hours', desc: 'Focus for 50 hours in total', icon: 'hourglass-outline', target: 50, value: (c) => Math.floor(totalMin(c) / 60) },
  { id: 'h100', title: '100 hours', desc: 'Focus for 100 hours in total', icon: 'medal-outline', target: 100, value: (c) => Math.floor(totalMin(c) / 60) },
  { id: 'k3', title: 'Three in a row', desc: 'Focus on 3 days in a row', icon: 'flame-outline', target: 3, value: bestStreak },
  { id: 'k7', title: 'Full week', desc: 'Focus on 7 days in a row', icon: 'flame-outline', target: 7, value: bestStreak },
  { id: 'k30', title: 'Monthly streak', desc: 'Focus on 30 days in a row', icon: 'bonfire-outline', target: 30, value: bestStreak },
  { id: 't1', title: 'Checked off', desc: 'Complete your first task', icon: 'checkmark-circle-outline', target: 1, value: (c) => c.tasks.filter((t) => t.isCompleted).length },
  { id: 't25', title: 'Task master', desc: 'Complete 25 tasks', icon: 'checkbox-outline', target: 25, value: (c) => c.tasks.filter((t) => t.isCompleted).length },
  { id: 't100', title: 'Getting things done', desc: 'Complete 100 tasks', icon: 'list-circle-outline', target: 100, value: (c) => c.tasks.filter((t) => t.isCompleted).length },
  { id: 'g1', title: 'On target', desc: 'Reach your daily goal', icon: 'flag-outline', target: 1, value: (c) => (c.goalMinutes > 0 ? [...dayMinutes(c.sessions).values()].filter((m) => m >= c.goalMinutes).length : 0) },
  { id: 'e1', title: 'Exam ready', desc: 'Reach the study target for an exam', icon: 'school-outline', target: 1, value: (c) => c.exams.filter((e) => (() => { const p = examPlan(e, c.sessions, c.today); return p.done >= p.target; })()).length },
  { id: 'd10', title: 'Deep focus', desc: 'Rate 10 sessions as 5 out of 5', icon: 'eye-outline', target: 10, value: (c) => c.sessions.filter((s) => s.rating === 5).length },
  { id: 'c20', title: 'Card collector', desc: 'Make 20 flashcards', icon: 'albums-outline', target: 20, value: (c) => c.tasks.reduce((a, t) => a + (t.cards?.length ?? 0), 0) },
  { id: 'eb', title: 'Early bird', desc: 'Start a session before 7 am', icon: 'sunny-outline', target: 1, value: (c) => c.sessions.filter((s) => hourOf(s) < 7).length },
  { id: 'no', title: 'Night owl', desc: 'Start a session after 11 pm', icon: 'moon-outline', target: 1, value: (c) => c.sessions.filter((s) => hourOf(s) >= 23).length },
];

export const doneIds = (c: Ctx): string[] => ACHIEVEMENTS.filter((a) => a.value(c) >= a.target).map((a) => a.id);

// ---- levels ----
export const TITLES = TIERS.map((t) => t.title);

/** XP: what each session earned (older ones: one per minute), 5 per finished task, 25 per achievement. */
export const xpOf = (c: Ctx, achievements: number) => c.sessions.reduce((a, s) => a + (s.xp ?? s.minutes), 0) + 5 * c.tasks.filter((t) => t.isCompleted).length + 25 * achievements;

export function levelInfo(xp: number) {
  const tier = [...TIERS].reverse().find((t) => xp >= t.minXp) ?? TIERS[0];
  const count = tier.maxLevel - tier.minLevel + 1, span = (tier.maxXp - tier.minXp) / count;
  const step = Math.max(0, Math.min(count - 1, Math.floor((xp - tier.minXp) / span)));
  const from = Math.round(tier.minXp + step * span), to = Math.round(tier.minXp + (step + 1) * span);
  return { level: tier.minLevel + step, title: tier.title, xp, from, to, pct: Math.min(1, (xp - from) / (to - from)) };
}

export const currentStreak = (c: Ctx) => streakDays(c.sessions, c.today);

// ---- garden ----
export type TreeKind = 'sprout' | 'sapling' | 'tree' | 'big';

/** A finished session grows a tree by its length. An early finish only grows a sprout. */
export function treeKind(s: Session): TreeKind {
  if (!s.isPomodoro || s.minutes < 10) return 'sprout';
  return s.minutes < 25 ? 'sapling' : s.minutes < 50 ? 'tree' : 'big';
}
