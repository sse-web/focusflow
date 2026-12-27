import { useColorScheme } from 'react-native';
import { useSettings } from './settings';
import type { Priority } from './types';

export interface Palette {
  bg: string; card: string; text: string; muted: string; border: string;
  primary: string; onPrimary: string; primarySoft: string;
  danger: string; ok: string; warn: string; info: string; dark: boolean;
}

export const light: Palette = {
  bg: '#F5F5FA', card: '#FFFFFF', text: '#15161C', muted: '#666B78', border: '#E6E6EE',
  primary: '#4F46E5', onPrimary: '#FFFFFF', primarySoft: '#ECEEFF',
  danger: '#D92D34', ok: '#15803D', warn: '#C97A00', info: '#3B6FD4', dark: false,
};
export const dark: Palette = {
  bg: '#0B0C12', card: '#15161D', text: '#ECEEF2', muted: '#9AA0AE', border: '#262833',
  primary: '#8B86FF', onPrimary: '#14142B', primarySoft: '#22234A',
  danger: '#FF7377', ok: '#4ADE80', warn: '#FBBF4A', info: '#7AA5FF', dark: true,
};

export const useTheme = (): Palette => {
  const mode = useSettings((s) => s.themeMode);
  const system = useColorScheme();
  return (mode === 'system' ? system === 'dark' : mode === 'dark') ? dark : light;
};
export const priorityColor = (p: Priority, t: Palette) => (p === 'high' ? t.danger : p === 'low' ? t.info : t.warn);

/** Shared shape tokens so every screen has the same rounded look. */
export const R = { card: 20, hero: 24, pill: 999, button: 16 };
