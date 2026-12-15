import { useColorScheme } from 'react-native';
import type { Priority } from './types';

export interface Palette {
  bg: string; card: string; text: string; muted: string; border: string;
  primary: string; onPrimary: string; primarySoft: string;
  danger: string; ok: string; warn: string; info: string; dark: boolean;
}

export const light: Palette = {
  bg: '#F6F5F2', card: '#FFFFFF', text: '#1D1F23', muted: '#666B74', border: '#E4E2DC',
  primary: '#4F46E5', onPrimary: '#FFFFFF', primarySoft: '#ECEEFF',
  danger: '#D92D34', ok: '#15803D', warn: '#C97A00', info: '#3B6FD4', dark: false,
};
export const dark: Palette = {
  bg: '#121317', card: '#1B1D23', text: '#ECEEF2', muted: '#A0A6B1', border: '#2D3039',
  primary: '#8B86FF', onPrimary: '#14142B', primarySoft: '#25264A',
  danger: '#FF7377', ok: '#4ADE80', warn: '#FBBF4A', info: '#7AA5FF', dark: true,
};

export const useTheme = (): Palette => (useColorScheme() === 'dark' ? dark : light);
export const priorityColor = (p: Priority, t: Palette) => (p === 'high' ? t.danger : p === 'low' ? t.info : t.warn);
