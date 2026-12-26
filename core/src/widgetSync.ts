import { FocusGuard } from '../modules/focus-guard';
import { useSettings } from './settings';
import { minutesOn, streakDays } from './stats';
import { useStore } from './store';
import { useTimer } from './timer';
import { todayStr } from './util/date';

/** Sends the timer and stats to the home screen widget. While a session runs the widget counts down by itself. */
export function startWidgetSync(): () => void {
  if (!FocusGuard.available) return () => {};
  let last = '';
  const push = () => {
    const tm = useTimer.getState();
    const sessions = useStore.getState().sessions;
    const today = todayStr();
    const json = JSON.stringify({
      running: tm.running, paused: !tm.running && tm.left < tm.total, mode: tm.mode,
      leftSec: tm.running ? 0 : tm.left, endAt: tm.running ? tm.endAt : 0,
      streak: streakDays(sessions, today), todayMin: minutesOn(sessions, today), goal: useSettings.getState().goalMinutes,
    });
    if (json !== last) { last = json; FocusGuard.updateWidget(json); }
  };
  push();
  const a = useTimer.subscribe(push);
  const b = useStore.subscribe(push);
  const c = useSettings.subscribe(push);
  return () => { a(); b(); c(); };
}
