import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Exam } from './plan';
import { uid } from './store';

/** Where the exam countdown wallpaper puts its text. t = top, m = middle, b = bottom; l = left, c = centre, r = right. */
export type WallpaperPos = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br';

/** The countdown wallpaper. Only one is active at a time. It stays on this phone: the photo is stored here, so it is not synced. */
export interface WallpaperCfg {
  examId: string;                        // the hero exam in 'single' layout
  examIds: string[];                     // the chosen exams, in display order
  layout: 'single' | 'all';
  theme?: { id: string; colors: string[]; accent: string } | null; // from a downloaded theme pack
  auto: boolean;                         // refresh every day
  bg: 'default' | 'photo';
  image: string | null;                  // path of the saved photo, when bg is 'photo'
  pos: WallpaperPos;
  size: 'small' | 'medium' | 'large';
  target: 'home' | 'lock' | 'both';
  showName: boolean; showDate: boolean; showRing: boolean;
}

interface Study {
  exams: Exam[];
  wallpaper: WallpaperCfg | null;
  goals: Record<string, number>; // subject -> focus minutes per week
  addExam: (e: Omit<Exam, 'id' | 'createdAt'>) => void;
  updateExam: (id: string, patch: Partial<Omit<Exam, 'id' | 'createdAt'>>) => void;
  removeExam: (id: string) => void;
  setWallpaper: (w: WallpaperCfg | null) => void;
  setGoal: (subject: string, minutes: number) => void;
}

export const useStudy = create<Study>()(
  persist(
    (set) => ({
      exams: [],
      wallpaper: null,
      goals: {},
      addExam: (e) => set((s) => ({ exams: [...s.exams, { ...e, id: uid(), createdAt: Date.now() }].slice(0, 20) })),
      updateExam: (id, patch) => set((s) => ({ exams: s.exams.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      removeExam: (id) => set((s) => {
        const exams = s.exams.filter((x) => x.id !== id);
        const w = s.wallpaper;
        if (!w) return { exams };
        const examIds = (w.examIds ?? [w.examId]).filter((x) => x !== id);
        return { exams, wallpaper: examIds.length ? { ...w, examIds, examId: w.examId === id ? examIds[0] : w.examId } : null };
      }),
      setWallpaper: (wallpaper) => set({ wallpaper }),
      setGoal: (subject, minutes) => set((s) => {
        const goals = { ...s.goals };
        if (minutes <= 0) delete goals[subject]; else goals[subject] = Math.min(minutes, 6000);
        return { goals };
      }),
    }),
    { name: 'focusflow-study', version: 1, storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ exams: s.exams, goals: s.goals, wallpaper: s.wallpaper }) }
  )
);
