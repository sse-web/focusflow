import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useStore } from './store';
import { toDateStr, todayStr } from './util/date';

/**
 * Hard daily wellness limit: 14 hours of focus max per calendar day,
 * leaving 8 hours for sleep and 2 hours for rest & personal time.
 * Once reached, FocusFlow locks on this device until local midnight (00:00).
 */
export const DAILY_CAP_HOURS = 14;
export const DAILY_CAP_MIN = DAILY_CAP_HOURS * 60; // 840 minutes
export const DAILY_CAP_SEC = DAILY_CAP_MIN * 60;   // 50,400 seconds
export const SLEEP_HOURS = 8;
export const REST_HOURS = 2;

interface DailyCapState {
  /** Local YYYY-MM-DD when the 14h hard lock was triggered on this device. */
  lockedDay: string | null;
  lockToday: () => void;
  clearIfNewDay: () => void;
}

export const useDailyCap = create<DailyCapState>()(
  persist(
    (set, get) => ({
      lockedDay: null,
      lockToday: () => {
        const today = todayStr();
        if (get().lockedDay !== today) set({ lockedDay: today });
      },
      clearIfNewDay: () => {
        const cur = get().lockedDay;
        if (cur && cur !== todayStr()) set({ lockedDay: null });
      },
    }),
    { name: 'focusflow-daily-cap', version: 1, storage: createJSONStorage(() => AsyncStorage) }
  )
);

/** Total completed focus seconds logged today from persisted sessions. */
export function loggedTodaySec(): number {
  const today = todayStr();
  let min = 0;
  for (const s of useStore.getState().sessions) {
    if (toDateStr(new Date(s.startedAt)) === today) min += s.minutes;
  }
  return min * 60;
}

/** Total focus seconds today including an actively running focus session's elapsed time. */
export function todayFocusedSec(activeElapsedSec = 0): number {
  return loggedTodaySec() + Math.max(0, Math.floor(activeElapsedSec));
}

/** True when this device has hit the 14-hour daily focus limit for today. */
export function isDailyLocked(activeElapsedSec = 0): boolean {
  const today = todayStr();
  if (useDailyCap.getState().lockedDay === today) return true;
  return todayFocusedSec(activeElapsedSec) >= DAILY_CAP_SEC;
}

/** Persists the device-level hard lock for today if 14 hours have been reached. */
export function enforceDailyCap(activeElapsedSec = 0): boolean {
  if (todayFocusedSec(activeElapsedSec) >= DAILY_CAP_SEC) {
    useDailyCap.getState().lockToday();
    return true;
  }
  useDailyCap.getState().clearIfNewDay();
  return useDailyCap.getState().lockedDay === todayStr();
}

/** Remaining milliseconds until local midnight (00:00:00 tomorrow). */
export function msUntilMidnight(now = Date.now()): number {
  const d = new Date(now);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, next.getTime() - now);
}

/** Formats milliseconds as HH:MM:SS for the lock-screen countdown. */
export function fmtCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
