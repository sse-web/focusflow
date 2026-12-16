import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cancel, ensurePermission, scheduleAt } from './notifications';
import { useStore } from './store';
import { useShield } from './shield';

export type Mode = 'focus' | 'break';

interface Timer {
  mode: Mode;
  focusMin: number;
  breakMin: number;
  total: number;        // seconds in this phase
  left: number;         // seconds remaining (exact while paused)
  running: boolean;
  endAt: number;        // epoch ms when the phase ends, while running
  notifId: string | null;
  message: string | null;
  reflectId: string | null; // the session that just finished, waiting for a focus rating
  start: () => Promise<void>;
  quickStart: () => Promise<void>;
  pause: () => Promise<void>;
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
  return { mode, total, left: total, running: false, endAt: 0, notifId: null as string | null };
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
      const locked = () => useShield.getState().strict && focusActive(get());
      const deny = (): void => {
        set({ message: 'Strict mode is on: finish the session first.' });
      };

      const complete = async () => {
        if (completing) return;
        completing = true;
        try {
          const s = get();
          await cancel(s.notifId);
          if (s.mode === 'focus') {
            const m = Math.max(1, Math.round(s.total / 60));
            useStore.getState().logSession(m, true);
            const all = useStore.getState().sessions;
            set({ ...fresh('break', s.focusMin, s.breakMin), message: `Focus complete. Logged ${m} min.`, reflectId: all[all.length - 1]?.id ?? null });
          } else {
            set({ ...fresh('focus', s.focusMin, s.breakMin), message: null });
          }
        } finally { completing = false; }
      };

      return {
        mode: 'focus', focusMin: 25, breakMin: 5, total: 1500, left: 1500, running: false, endAt: 0, notifId: null, message: null, reflectId: null,

        start: async () => {
          const s = get();
          if (s.running) return;
          await ensurePermission();
          const endAt = Date.now() + s.left * 1000;
          set({ running: true, endAt });
          const id = await scheduleAt(
            endAt,
            s.mode === 'focus' ? 'Focus complete 🎉' : 'Break over',
            s.mode === 'focus' ? `Take a ${s.breakMin} min break.` : 'Ready for the next session?'
          );
          if (!get().running) { await cancel(id); return; } // paused while scheduling
          set({ notifId: id });
        },

        // Used by the play button on a task: begin a focus session unless one is already running.
        quickStart: async () => {
          const s = get();
          if (s.running) return;
          if (s.mode === 'break') set(fresh('focus', s.focusMin, s.breakMin));
          await get().start();
        },

        pause: async () => {
          const s = get();
          if (!s.running) return;
          if (locked()) return deny();
          const left = Math.max(1, remaining());
          set({ running: false, left, notifId: null });
          await cancel(s.notifId);
        },

        reset: async () => { if (locked()) return deny(); const s = get(); await cancel(s.notifId); set(fresh(s.mode, s.focusMin, s.breakMin)); },

        finishEarly: async () => {
          const s = get();
          if (s.mode !== 'focus') return;
          if (locked()) return deny();
          const m = Math.round((s.total - remaining()) / 60);
          await cancel(s.notifId);
          if (m >= 1) {
            useStore.getState().logSession(m, false);
            set({ ...fresh('focus', s.focusMin, s.breakMin), message: `Logged ${m} min.` });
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
          if (left <= 0) { void complete(); return; }
          if (left !== s.left) set({ left });
        },
      };
    },
    { name: 'focusflow-timer', version: 1, storage: createJSONStorage(() => AsyncStorage) }
  )
);
