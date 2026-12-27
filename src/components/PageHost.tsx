import React from 'react';
import { HabitsSheet, ParkingSheet, RevisionSheet, SyllabusSheet } from '../extras/Study';
import { ExportSheet, FocusModesSheet, GrayscaleSheet, PickupsSheet, ThemesSheet } from '../extras/Tools';
import { useShield } from '../shield';
import { focusActive, useTimer } from '../timer';
import { useUi, type Page } from '../ui';
import AppTimerSheet from './AppTimerSheet';
import PluginsHubSheet from './PluginsHubSheet';
import SocialSheet from './SocialSheet';
import WallpaperPage from './WallpaperPage';

const SHEETS: Partial<Record<Page, React.ComponentType<{ onClose: () => void }>>> = {
  plugins: PluginsHubSheet, wallpaper: WallpaperPage, focusmodes: FocusModesSheet, syllabus: SyllabusSheet, habits: HabitsSheet, revision: RevisionSheet,
  rooms: SocialSheet, parking: ParkingSheet, pickups: PickupsSheet, export: ExportSheet, themes: ThemesSheet, grayscale: GrayscaleSheet,
};

/** The pages that can be opened from anywhere: the Plugins screen and the plugins' own pages. */
export default function PageHost() {
  const page = useUi((s) => s.page);
  const close = useUi((s) => s.closePage);
  const strict = useShield((s) => s.strict);
  const timer = useTimer();
  if (page === 'timelock') return <AppTimerSheet locked={strict && focusActive(timer)} onClose={close} />;
  const Sheet = page ? SHEETS[page] : null;
  return Sheet ? <Sheet onClose={close} /> : null;
}
