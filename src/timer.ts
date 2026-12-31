import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cancel, ensurePermission, scheduleAt } from './notifications';
import { useStore } from './store';
import { useShield } from './shield';
import { FocusGuard } from '../modules/focus-guard';
import { useExtras } from './extras/store';
import { DAILY_CAP_SEC, enforceDailyCap, isDailyLocked, todayFocusedSec } from './dailyCap';

export const MAX_SESSION = 12 * 3600;
const blockTotal = () => (FocusGuard.available ? Object.values(FocusGuard.getBlockCounts() as Record<string, number>).reduce((a, n) => a + n, 0) : 0);

export type Mode = 'focus' | 'break';

interface Timer {
  mode: Mode;
  focusMin: number;
  breakMin: number;
  total: number;        // seconds in this phase
  left: number;         // seconds remaining (exact while paused)
  running: boolean;
  over: number;         // focus seconds past the target
  blocksAt: number;     // block-screen count when the session began
  endAt: number;        // epoch ms when the phase ends, while running
  notifId: string | null;
  message: string | null;
  reflectId: string | null; // the session that just finished, waiting for a focus rating
  pausedForUpdate: boolean; // true while an in-app APK update is installing so the timer auto-resumes right after
  pausedForUpdateOver: number; // overtime seconds preserved across an app update
  start: () => Promise<void>;
  quickStart: () => Promise<void>;
  pause: () => Promise<void>;
  pauseForUpdate: () => Promise<void>;
  resumeAfterUpdate: (resumedAt?: number) => Promise<void>;
  reset: () => Promise<void>;
  finishEarly: () => Promise<void>;
  skip: () => Promise<void>;
  setMode: (m: Mode) => void;
  setDurations: (f?: number, b?: number) => void;
  tick: () => void;
}

/** A session is active while it runs, and while it is paused part-way through. */
export const focusActive = (s: { mode: Mode; running: boolean; left: number; total: number }) =>
  s.mode === 'focus' && (s.running || s.left < s.total);

const fresh = (mode: Mode, f: number, b: number) => {
  const total = (mode === 'focus' ? f : b) * 60;
  return { mode, total, left: total, running: false, endAt: 0, over: 0, notifId: null as string | null, pausedForUpdate: false, pausedForUpdateOver: 0 };
};
let completing = false;

/**
 * The timer stores an end timestamp, not a counter, so it stays correct when the app is in the background
 * or closed. A scheduled notification tells the user when the phase ends; the session is logged as soon as
 * the app next runs `tick()`.
 */
export const useTimer = create<Timer>()(
  persist(
    (set, get) => {
      const remaining = () => { const s = get(); return s.running ? Math.max(0, Math.ceil((s.endAt - Date.now()) / 1000)) : s.left; };

      // Strict mode: no pausing, stopping or leaving a focus session early.
      const locked = () => useShield.getState().strict && focusActive(get()) && !get().over;
      const deny = (): void => { set({ message: 'Strict mode is on: finish the session first.' }); };

      const complete = async () => {
        if (completing) return;
        completing = true;
        try {
          const s = get();
          await cancel(s.notifId);
          if (s.mode === 'focus') {
            // The daily limit can end a session before its target: log only the time actually focused.
            const remain = Math.max(0, Math.ceil((s.endAt - Date.now()) / 1000));
            const done = s.over > 0 || remain === 0;
            const m = Math.max(1, Math.round(Math.min(MAX_SESSION, s.total - remain + s.over) / 60));
            useStore.getState().logSession(m, done, blockTotal() - s.blocksAt);
            enforceDailyCap();
            const all = useStore.getState().sessions;
            set({ ...fresh('break', s.focusMin, s.breakMin), message: `Focus complete. Logged ${m} min.`, reflectId: all[all.length - 1]?.id ?? null });
          } else {
            set({ ...fresh('focus', s.focusMin, s.breakMin), message: null });
          }
        } finally { completing = false; }
      };

      return {
        mode: 'focus', focusMin: 25, breakMin: 5, total: 1500, left: 1500, running: false, endAt: 0, over: 0, blocksAt: 0, notifId: null, message: null, reflectId: null,
        pausedForUpdate: false, pausedForUpdateOver: 0,

        start: async () => {
          const s = get();
          if (s.running) return;
          if (isDailyLocked()) { enforceDailyCap(); set({ message: '14-hour daily focus limit reached. Rest until midnight.' }); return; }
          await ensurePermission();
          const endAt = Date.now() + s.left * 1000;
          set({ running: true, endAt, pausedForUpdate: false, pausedForUpdateOver: 0, ...(s.left === s.total ? { blocksAt: blockTotal() } : {}) });
          const id = await scheduleAt(
            endAt,
            s.mode === 'focus' ? 'Target reached 🎉' : 'Break over',
            s.mode === 'focus' ? 'Keep going for extra XP, or finish when you are ready.' : 'Ready for the next session?'
          );
          if (!get().running) { await cancel(id); return; } // paused while scheduling
          set({ notifId: id });
        },

        // Used by the play button on a task: begin a focus session unless one is already running.
        quickStart: async () => {
          const s = get();
          if (s.running) return;
          if (isDailyLocked()) { enforceDailyCap(); set({ message: '14-hour daily focus limit reached. Rest until midnight.' }); return; }
          if (s.mode === 'break') set(fresh('focus', s.focusMin, s.breakMin));
          await get().start();
        },

        pause: async () => {
          const s = get();
          if (!s.running) return;
          if (s.over) return get().finishEarly();
          if (locked()) return deny();
          const left = Math.max(1, remaining());
          set({ running: false, left, notifId: null, pausedForUpdate: false, pausedForUpdateOver: 0 });
          await cancel(s.notifId);
        },

        /** Pauses the active timer right before Android installs an update (allowed even in Strict Mode). */
        pauseForUpdate: async () => {
          const s = get();
          if (!s.running) return;
          const now = Date.now();
          const isOver = s.mode === 'focus' && s.endAt > 0 && now >= s.endAt;
          const over = isOver ? Math.max(1, Math.floor((now - s.endAt) / 1000)) : 0;
          const left = isOver ? 0 : Math.max(1, Math.ceil((s.endAt - now) / 1000));
          set({ running: false, left, over, notifId: null, pausedForUpdate: true, pausedForUpdateOver: over });
          await cancel(s.notifId);
        },

        /** Automatically resumes a session that was paused for an app update, from the exact moment the update finished. */
        resumeAfterUpdate: async (resumedAt?: number) => {
          const s = get();
          if (!s.pausedForUpdate) return;
          if (isDailyLocked()) {
            set({ pausedForUpdate: false, pausedForUpdateOver: 0 });
            enforceDailyCap();
            return;
          }
          const now = Date.now();
          const base = resumedAt && resumedAt > 0 && resumedAt <= now ? resumedAt : now;
          if (s.pausedForUpdateOver > 0 && s.mode === 'focus') {
            const endAt = base - s.pausedForUpdateOver * 1000;
            const over = Math.max(1, Math.floor((now - endAt) / 1000));
            set({ running: true, endAt, left: 0, over, pausedForUpdate: false, pausedForUpdateOver: 0, notifId: null });
            return;
          }
          const endAt = base + s.left * 1000;
          const left = Math.max(0, Math.ceil((endAt - now) / 1000));
          const over = left === 0 && s.mode === 'focus' ? Math.max(0, Math.floor((now - endAt) / 1000)) : 0;
          set({ running: true, endAt, left, over, pausedForUpdate: false, pausedForUpdateOver: 0 });
          if (endAt > now) {
            const id = await scheduleAt(
              endAt,
              s.mode === 'focus' ? 'Target reached 🎉' : 'Break over',
              s.mode === 'focus' ? 'Keep going for extra XP, or finish when you are ready.' : 'Ready for the next session?'
            );
            if (!get().running) { await cancel(id); return; }
            set({ notifId: id });
          }
        },

        reset: async () => { if (get().over) return get().finishEarly(); if (locked()) return deny(); const s = get(); await cancel(s.notifId); set(fresh(s.mode, s.focusMin, s.breakMin)); },

        finishEarly: async () => {
          const s = get();
          if (s.mode !== 'focus') return;
          if (locked()) return deny();
          const done = s.over > 0 || remaining() === 0;
          const m = Math.floor(Math.min(MAX_SESSION, s.total - remaining() + s.over) / 60);
          await cancel(s.notifId);
          if (m >= 1) {
            useStore.getState().logSession(m, done, blockTotal() - s.blocksAt);
            const all = useStore.getState().sessions;
            set({ ...fresh('focus', s.focusMin, s.breakMin), message: `Logged ${m} min.`, reflectId: all[all.length - 1]?.id ?? null });
          } else {
            set({ ...fresh('focus', s.focusMin, s.breakMin), message: 'Under a minute, nothing logged.' });
          }
        },

        skip: async () => { const s = get(); await cancel(s.notifId); set(fresh('focus', s.focusMin, s.breakMin)); },

        setMode: (m) => { const s = get(); if (!s.running && !locked()) set(fresh(m, s.focusMin, s.breakMin)); },

        setDurations: (f, b) => {
          const s = get();
          if (s.running) return;
          const focusMin = f ?? s.focusMin, breakMin = b ?? s.breakMin;
          set({ focusMin, breakMin });
          if (s.left === s.total) set(fresh(s.mode, focusMin, breakMin));
        },

        tick: () => {
          const s = get();
          if (!s.running) return;
          const left = Math.ceil((s.endAt - Date.now()) / 1000);
          if (s.mode === 'focus') {
            const elapsed = Math.max(0, s.total - Math.max(0, left) + (left <= 0 ? Math.floor((Date.now() - s.endAt) / 1000) : 0));
            if (todayFocusedSec(elapsed) >= DAILY_CAP_SEC) {
              enforceDailyCap(elapsed);
              void complete();
              return;
            }
          }
          if (left <= 0) {
            const over = Math.floor((Date.now() - s.endAt) / 1000);
            // Auto cycles and breaks still end on time. Focus otherwise runs on until Finish, or 12 hours.
            if (s.mode === 'break' || useExtras.getState().modes.chain || s.total + over >= MAX_SESSION) {
              if (s.mode === 'focus') set({ over: Math.max(0, Math.min(over, MAX_SESSION - s.total)) });
              void complete();
            } else if (over !== s.over || s.left) set({ left: 0, over });
            return;
          }
          if (left !== s.left) set({ left });
        },
      };
    },
    { name: 'focusflow-timer', version: 1, storage: createJSONStorage(() => AsyncStorage) }
  )
);
