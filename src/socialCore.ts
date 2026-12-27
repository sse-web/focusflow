import { addDaysTo } from './plan';

/** 30 characters, oldest to newest: '1' for each day with focus time. Shared with friends so you can build a streak together. */
export function daysString(minutesByDay: Map<string, number>, today: string): string {
  let out = '';
  for (let i = 29; i >= 0; i--) out += (minutesByDay.get(addDaysTo(today, -i)) ?? 0) > 0 ? '1' : '0';
  return out;
}

/** Consecutive days, ending today or yesterday, on which both of you focused. */
export function sharedStreak(mine: string, theirs: string): number {
  if (mine.length !== 30 || theirs.length !== 30) return 0;
  let i = mine[29] === '1' && theirs[29] === '1' ? 29 : 28; // today isn't over yet, so a missing today doesn't break it
  let n = 0;
  while (i >= 0 && mine[i] === '1' && theirs[i] === '1') { n++; i--; }
  return n;
}

export const code4 = (c: string) => (c.length === 8 ? c.slice(0, 4) + '-' + c.slice(4) : c);
