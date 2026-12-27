import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useExtras } from './extras/store';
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

const PALETTES: Record<string, { light: Partial<Palette>; dark: Partial<Palette> }> = {
  amoled: { light: {}, dark: { bg: '#000000', card: '#0A0A0C', border: '#1C1C22' } },
  forest: { light: { primary: '#166534', primarySoft: '#DCFCE7' }, dark: { primary: '#6FE3A1', primarySoft: '#143524', onPrimary: '#06120C' } },
  paper: { light: { bg: '#F7F1E3', card: '#FFFBF0', border: '#E8DFC8', primary: '#9A5B13', primarySoft: '#F4E6C8' }, dark: { bg: '#17130C', card: '#211B11', border: '#352C1C', primary: '#E5B567', primarySoft: '#3A2F18', onPrimary: '#17130C' } },
  mono: { light: { primary: '#222222', primarySoft: '#E8E8E8' }, dark: { primary: '#E6E6E6', primarySoft: '#2A2A2A', onPrimary: '#111111' } },
};

export const useTheme = (): Palette => {
  const name = useExtras((s) => s.palette);
  const mode = useSettings((s) => s.themeMode);
  const system = useColorScheme();
  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  const base = isDark ? dark : light;
  const extra = PALETTES[name]?.[isDark ? 'dark' : 'light'];
  return useMemo(() => (extra ? { ...base, ...extra } : base), [base, extra]);
};
export const priorityColor = (p: Priority, t: Palette) => (p === 'high' ? t.danger : p === 'low' ? t.info : t.warn);

/** Shared shape tokens so every screen has the same rounded look. */
export const R = { card: 20, hero: 24, pill: 999, button: 16 };
