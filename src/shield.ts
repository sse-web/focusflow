import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type BlockMode = 'ALLOW_ONLY' | 'BLOCK_SELECTED';

/** days: 1 = Monday ... 7 = Sunday. Times are minutes since midnight; end < start runs past midnight. */
export interface Schedule { id: string; name: string; days: number[]; startMin: number; endMin: number; enabled: boolean }

export const PRESETS: [string, string[]][] = [
  ['YouTube', ['com.google.android.youtube']],
  ['Facebook', ['com.facebook.katana', 'com.facebook.lite']],
  ['Instagram', ['com.instagram.android']],
  ['TikTok', ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill']],
  ['X', ['com.twitter.android']],
  ['Snapchat', ['com.snapchat.android']],
  ['Reddit', ['com.reddit.frontpage']],
  ['Netflix', ['com.netflix.mediaclient']],
];

interface Shield {
  enabled: boolean;
  mode: BlockMode;
  blocked: string[];
  allowed: string[];
  strict: boolean;
  schedules: Schedule[];
  update: (p: Partial<Pick<Shield, 'enabled' | 'mode' | 'blocked' | 'allowed' | 'strict'>>) => void;
  upsertSchedule: (s: Schedule) => void;
  removeSchedule: (id: string) => void;
}

export const useShield = create<Shield>()(
  persist(
    (set) => ({
      enabled: true,
      mode: 'ALLOW_ONLY',
      blocked: PRESETS.flatMap(([, p]) => p),
      allowed: [],
      strict: false,
      schedules: [],
      update: (p) => set(p),
      upsertSchedule: (s) => set((st) => ({ schedules: st.schedules.some((x) => x.id === s.id) ? st.schedules.map((x) => (x.id === s.id ? s : x)) : [...st.schedules, s] })),
      removeSchedule: (id) => set((st) => ({ schedules: st.schedules.filter((x) => x.id !== id) })),
    }),
    {
      name: 'focusflow-shield',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled, mode: s.mode, blocked: s.blocked, allowed: s.allowed, strict: s.strict, schedules: s.schedules }),
    }
  )
);
