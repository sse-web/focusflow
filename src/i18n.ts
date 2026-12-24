import en from '../locales/en.json';
import { LOCALES } from './locales.generated';
import { useSettings } from './settings';

/** Every translation key. English (locales/en.json) is the source: a missing translation falls back to it. */
export type Key = Exclude<keyof typeof en, '_meta'>;

/** All languages found in locales/, with the name each one gives for itself. */
export const LANGUAGES: { code: string; name: string }[] = Object.keys(LOCALES).map((code) => ({
  code, name: ((LOCALES[code]._meta as { name?: string } | undefined)?.name) ?? code,
}));

const text = (lang: string, k: string): string => {
  const v = LOCALES[lang]?.[k];
  if (typeof v === 'string' && v.trim()) return v;
  const f = LOCALES.en[k];
  return typeof f === 'string' ? f : k;
};

/** Translate outside React, for example for notification text. */
export const translate = (k: Key): string => text(useSettings.getState().lang, k);

/** Returns a translate function for the chosen language. */
export function useT() {
  const lang = useSettings((s) => s.lang);
  return (k: Key): string => text(lang, k);
}
