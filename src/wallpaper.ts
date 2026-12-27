import { AppState } from 'react-native';
import { FocusGuard } from '../modules/focus-guard';
import { translate } from './i18n';
import type { Exam } from './plan';
import { useStudy, type WallpaperCfg } from './study';
import { toDateStr } from './util/date';

export const defaultWallpaper = (examId: string): WallpaperCfg => ({
  examId, examIds: [examId], layout: 'single', auto: true, bg: 'default', image: null, pos: 'mc', size: 'medium', target: 'both', showName: true, showDate: true, showRing: true,
});

/** What the native code needs to draw the picture: the exams, the options, and the words in the user's language. */
export function nativeConfig(exams: Exam[], w: WallpaperCfg): string {
  // Settings saved by an older version have only examId.
  const ids = w.examIds ?? [w.examId];
  const chosen = ids.map((id) => exams.find((e) => e.id === id)).filter((e): e is Exam => !!e).slice(0, 6);
  const hero = chosen.find((e) => e.id === w.examId) ?? chosen[0];
  const item = (e: Exam) => ({ name: e.name, date: e.date, created: toDateStr(new Date(e.createdAt)) });
  return JSON.stringify({
    ...item(hero), layout: w.layout ?? 'single', exams: chosen.map(item),
    bg: w.bg === 'photo' && w.image ? 'photo' : 'default', image: w.image ?? '',
    pos: w.pos, size: w.size, target: w.target, showName: w.showName, showDate: w.showDate, showRing: w.showRing, auto: w.auto, accent: w.theme?.accent ?? '#8B86FF', colors: w.theme?.colors ?? null,
    labels: { one: translate('wp.label.one'), many: translate('wp.label.many'), today: translate('wp.label.today'), done: translate('wp.label.done') },
  });
}

/**
 * Keeps the wallpaper in step with the app: re-sends the settings (an edited exam date, a new language) and redraws if the day has changed.
 * The phone also redraws it by itself shortly after midnight; this covers phones that stop background alarms to save battery.
 */
export async function refreshWallpaper(): Promise<void> {
  const { wallpaper, exams, setWallpaper } = useStudy.getState();
  if (!wallpaper || !FocusGuard.available) return;
  const ids = wallpaper.examIds ?? [wallpaper.examId];
  if (!exams.some((e) => ids.includes(e.id))) { setWallpaper(null); FocusGuard.clearCountdownWallpaper(); return; }
  try { await FocusGuard.refreshCountdownWallpaper(nativeConfig(exams, wallpaper)); } catch { /* it will be tried again the next time the app opens */ }
}

export function startWallpaper(): () => void {
  const first = setTimeout((): void => { void refreshWallpaper(); }, 4000);
  const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void refreshWallpaper(); });
  return () => { clearTimeout(first); sub.remove(); };
}
