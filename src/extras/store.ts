import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Chapter } from './logic';

export type PaletteName = 'default' | 'amoled' | 'forest' | 'paper' | 'mono';
export interface Note { id: string; kind: 'formula' | 'mistake' | 'card'; subject: string; q: string; a: string; box: number; due: string; pack?: string }
export interface Habit { id: string; name: string; done: string[] }

export interface Extras {
  chapters: Chapter[];
  habits: Habit[];
  notes: Note[];
  parked: { id: string; text: string; at: number }[];
  modes: { lockdown: boolean; flip: boolean; zen: boolean; chain: boolean };
  palette: PaletteName;
  chime: boolean;
  grayscale: boolean;
}

export const useExtras = create<Extras>()(
  persist(
    (): Extras => ({ chapters: [], habits: [], notes: [], parked: [], modes: { lockdown: false, flip: false, zen: false, chain: false }, palette: 'default', chime: false, grayscale: false }),
    { name: 'focusflow-extras', version: 1, storage: createJSONStorage(() => AsyncStorage) }
  )
);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
