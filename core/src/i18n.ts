import { FocusGuard } from '../modules/focus-guard';
import { EN, LANGUAGE_NAMES, LOCALES } from './locales.generated';
import { useSettings } from './settings';

/** Every translation key. English (locales/en.json) is the source: a missing translation falls back to it. */
export type Key = Exclude<keyof typeof EN, '_meta'>;

/** Every language with the name it gives itself. Only English and Hindi are built into the app. */
export const LANGUAGES = LANGUAGE_NAMES;
export const BUILT_IN = Object.keys(LOCALES);

const loaded: Record<string, Record<string, unknown>> = {};
const missedAt: Record<string, number> = {};

/** The strings for a language: built in, or read once from the Language plugin. */
function table(lang: string): Record<string, unknown> | undefined {
  if (LOCALES[lang]) return LOCALES[lang];
  if (loaded[lang]) return loaded[lang];
  if (Date.now() - (missedAt[lang] ?? 0) < 3000) return undefined; // not installed: don't ask on every string
  try {
    const raw = FocusGuard.readLanguage(lang);
    if (raw) return (loaded[lang] = JSON.parse(raw));
  } catch { /* unreadable: show English */ }
  missedAt[lang] = Date.now();
  return undefined;
}

const text = (lang: string, k: string): string => {
  const v = table(lang)?.[k];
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
