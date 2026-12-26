import React from 'react';
import { useShield } from '../shield';
import { focusActive, useTimer } from '../timer';
import { useUi } from '../ui';
import AppTimerSheet from './AppTimerSheet';
import PluginsHubSheet from './PluginsHubSheet';
import WallpaperPage from './WallpaperPage';

/** The pages that can be opened from anywhere: the Plugins screen and the plugins' own pages. */
export default function PageHost() {
  const page = useUi((s) => s.page);
  const close = useUi((s) => s.closePage);
  const strict = useShield((s) => s.strict);
  const timer = useTimer();
  if (page === 'plugins') return <PluginsHubSheet onClose={close} />;
  if (page === 'timers') return <AppTimerSheet locked={strict && focusActive(timer)} onClose={close} />;
  if (page === 'wallpaper') return <WallpaperPage onClose={close} />;
  return null;
}
