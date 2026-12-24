import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LOCALES } from './locales.generated';

export type Lang = string; // a code from locales/, such as 'en' or 'hi'
export type ThemeMode = 'system' | 'light' | 'dark';
export type Ambient = 'off' | 'rain' | 'white' | 'brown' | 'waves';
export interface Preset { f: number; b: number }

interface Settings {
  goalMinutes: number;
  lang: Lang;
  themeMode: ThemeMode;
  sound: boolean;
  vibrate: boolean;
  onboarded: boolean;
  presets: Preset[];
  reportOn: boolean;
  autoUpdate: boolean;
  reminderOn: boolean;
  reminderH: number;
  reminderM: number;
  saverOn: boolean;
  dnd: boolean;
  ambient: Ambient;
  setGoal: (m: number) => void;
  set: (p: Partial<Pick<Settings, 'lang' | 'themeMode' | 'sound' | 'vibrate' | 'onboarded' | 'reportOn' | 'autoUpdate' | 'reminderOn' | 'reminderH' | 'reminderM' | 'saverOn' | 'dnd' | 'ambient'>>) => void;
  addPreset: (p: Preset) => void;
  removePreset: (p: Preset) => void;
}

/** The phone's language if the app has it, otherwise English. Only used before the user chooses one. */
const detectLang = (): string => {
  try {
    const l = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
    return LOCALES[l] ? l : LOCALES[l.split('-')[0]] ? l.split('-')[0] : 'en';
  } catch { return 'en'; }
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      goalMinutes: 120, lang: detectLang(), themeMode: 'system', sound: true, vibrate: true, onboarded: false,
      presets: [{ f: 25, b: 5 }, { f: 50, b: 10 }],
      reportOn: false, autoUpdate: true, reminderOn: false, reminderH: 18, reminderM: 0, saverOn: false, dnd: false, ambient: 'off',
      setGoal: (goalMinutes) => set({ goalMinutes }),
      set: (p) => set(p),
      addPreset: (p) => set((s) => {
        const n = { f: clamp(p.f, 1, 180), b: clamp(p.b, 1, 60) };
        if (s.presets.some((x) => x.f === n.f && x.b === n.b) || s.presets.length >= 8) return s;
        return { presets: [...s.presets, n] };
      }),
      removePreset: (p) => set((s) => ({ presets: s.presets.filter((x) => !(x.f === p.f && x.b === p.b)) })),
    }),
    {
      name: 'focusflow-settings', version: 1, storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ goalMinutes: s.goalMinutes, lang: s.lang, themeMode: s.themeMode, sound: s.sound, vibrate: s.vibrate, onboarded: s.onboarded, presets: s.presets, reportOn: s.reportOn, autoUpdate: s.autoUpdate, reminderOn: s.reminderOn, reminderH: s.reminderH, reminderM: s.reminderM, saverOn: s.saverOn, dnd: s.dnd, ambient: s.ambient }),
    }
  )
);

/** True once saved settings have been loaded, so the first screen doesn't flash the wrong state. */
export function useHydrated(): boolean {
  const [h, setH] = useState(useSettings.persist.hasHydrated());
  useEffect(() => {
    const off = useSettings.persist.onFinishHydration(() => setH(true));
    setH(useSettings.persist.hasHydrated());
    return off;
  }, []);
  return h;
}
