import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Exam } from './plan';
import { uid } from './store';

interface Study {
  exams: Exam[];
  goals: Record<string, number>; // subject -> focus minutes per week
  addExam: (e: Omit<Exam, 'id' | 'createdAt'>) => void;
  removeExam: (id: string) => void;
  setGoal: (subject: string, minutes: number) => void;
}

export const useStudy = create<Study>()(
  persist(
    (set) => ({
      exams: [],
      goals: {},
      addExam: (e) => set((s) => ({ exams: [...s.exams, { ...e, id: uid(), createdAt: Date.now() }].slice(0, 20) })),
      removeExam: (id) => set((s) => ({ exams: s.exams.filter((x) => x.id !== id) })),
      setGoal: (subject, minutes) => set((s) => {
        const goals = { ...s.goals };
        if (minutes <= 0) delete goals[subject]; else goals[subject] = Math.min(minutes, 6000);
        return { goals };
      }),
    }),
    { name: 'focusflow-study', version: 1, storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ exams: s.exams, goals: s.goals }) }
  )
);
