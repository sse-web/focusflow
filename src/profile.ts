import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const AVATAR_COLORS = ['#4F46E5', '#0891B2', '#059669', '#D97706', '#DC2626', '#7C3AED', '#DB2777'] as const;

export interface LocalProfile {
  displayName: string;
  bio: string;
  goal: string;
  avatarColor: string;
  update: (patch: Partial<Pick<LocalProfile, 'displayName' | 'bio' | 'goal' | 'avatarColor'>>) => void;
}

/** Local user profile (works offline and syncs to Social when signed in & joined). */
export const useProfile = create<LocalProfile>()(
  persist(
    (set) => ({
      displayName: '',
      bio: '',
      goal: '',
      avatarColor: AVATAR_COLORS[0],
      update: (patch) => set((s) => ({ ...s, ...patch })),
    }),
    { name: 'focusflow-profile', version: 1, storage: createJSONStorage(() => AsyncStorage) }
  )
);

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'FF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
