import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ACHIEVEMENTS, doneIds, levelInfo, xpOf, type Ctx } from './progress';
import { useSettings } from './settings';
import { useStore } from './store';
import { useStudy } from './study';
import { todayStr, useToday } from './util/date';

/** When each achievement was unlocked on this phone. The achievements themselves are worked out from the data, so they also work after a restore. */
interface ProgressState { unlocked: Record<string, number>; primed: boolean; lastLevel: number }
export const useProgress = create<ProgressState>()(
  persist(() => ({ unlocked: {} as Record<string, number>, primed: false as boolean, lastLevel: 1 }), { name: 'focusflow-progress', version: 1, storage: createJSONStorage(() => AsyncStorage) })
);

export interface Toast { id: string; title: string; body: string; icon: string }
interface ToastState { queue: Toast[]; push: (t: Toast) => void; shift: () => void }
export const useToast = create<ToastState>()((set) => ({
  queue: [],
  push: (t) => set((s) => ({ queue: [...s.queue, t].slice(-5) })),
  shift: () => set((s) => ({ queue: s.queue.slice(1) })),
}));

export function buildCtx(): Ctx {
  return { sessions: useStore.getState().sessions, tasks: useStore.getState().tasks, exams: useStudy.getState().exams, goalMinutes: useSettings.getState().goalMinutes, today: todayStr() };
}

/** Level, XP and unlocked achievements for the screens. */
export function useProgressInfo() {
  const sessions = useStore((s) => s.sessions);
  const tasks = useStore((s) => s.tasks);
  const exams = useStudy((s) => s.exams);
  const goalMinutes = useSettings((s) => s.goalMinutes);
  const today = useToday();
  return useMemo(() => {
    const ctx: Ctx = { sessions, tasks, exams, goalMinutes, today };
    const done = new Set(doneIds(ctx));
    return { ctx, done, info: levelInfo(xpOf(ctx, done.size)) };
  }, [sessions, tasks, exams, goalMinutes, today]);
}

/** Watches for new achievements and level-ups and shows a banner. The first run only records what is already earned. */
export function startProgressWatch(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const check = () => {
    if (!useProgress.persist.hasHydrated()) return;
    const ctx = buildCtx();
    const ids = doneIds(ctx);
    const level = levelInfo(xpOf(ctx, ids.length)).level;
    const st = useProgress.getState();
    if (!st.primed) {
      const unlocked: Record<string, number> = {};
      ids.forEach((id) => { unlocked[id] = Date.now(); });
      useProgress.setState({ unlocked, primed: true, lastLevel: level });
      return;
    }
    const fresh = ids.filter((id) => !st.unlocked[id]);
    if (fresh.length) {
      const unlocked = { ...st.unlocked };
      fresh.forEach((id) => { unlocked[id] = Date.now(); });
      useProgress.setState({ unlocked });
      const push = useToast.getState().push;
      if (fresh.length > 3) push({ id: 'many' + Date.now(), title: 'Achievements unlocked', body: `${fresh.length} new achievements`, icon: 'trophy-outline' });
      else fresh.forEach((id) => { const a = ACHIEVEMENTS.find((x) => x.id === id); if (a) push({ id, title: 'Achievement unlocked', body: a.title, icon: a.icon }); });
    }
    if (level > st.lastLevel) useToast.getState().push({ id: 'lvl' + level, title: `Level ${level}`, body: levelInfo(xpOf(ctx, ids.length)).title, icon: 'leaf-outline' });
    if (level !== st.lastLevel) useProgress.setState({ lastLevel: level });
  };
  const later = () => { if (timer) clearTimeout(timer); timer = setTimeout(check, 800); };
  const subs = [useStore.subscribe(later), useStudy.subscribe(later), useProgress.persist.onFinishHydration(later)];
  const first = setTimeout(check, 3000);
  return () => { subs.forEach((u) => u()); clearTimeout(first); if (timer) clearTimeout(timer); };
}
