import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface Settings { goalMinutes: number; setGoal: (m: number) => void }

export const useSettings = create<Settings>()(
  persist(
    (set) => ({ goalMinutes: 120, setGoal: (goalMinutes) => set({ goalMinutes }) }),
    { name: 'focusflow-settings', version: 1, storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ goalMinutes: s.goalMinutes }) }
  )
);
