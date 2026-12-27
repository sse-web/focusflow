/** Turns the timer into what friends see, and formats it. Pure, so the tests can run it. */
import type { Presence } from './social';

export interface TimerLike { running: boolean; mode: 'focus' | 'break'; endAt: number }

export function presenceOf(t: TimerLike): { status: 'focusing' | 'break' | 'online'; endAt: number | null } {
  return t.running ? { status: t.mode === 'focus' ? 'focusing' : 'break', endAt: t.endAt } : { status: 'online', endAt: null };
}

export function pill(p: Presence | undefined, now = Date.now()): string {
  if (!p || p.status === 'offline') return '';
  if (p.status === 'online') return 'Online';
  const left = p.endAt ? Math.ceil((p.endAt - now) / 60000) : 0;
  const word = p.status === 'focusing' ? 'Focusing' : 'On a break';
  return left > 0 ? `${word} · ${left}m left` : word;
}
