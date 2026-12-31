import { FocusGuard } from '../modules/focus-guard';
import { useSettings } from './settings';
import { minutesOn, streakDays } from './stats';
import { useStore } from './store';
import { useTimer } from './timer';
import { doneIds, levelInfo, xpOf } from './progress';
import { buildCtx } from './progressStore';
import { todayStr } from './util/date';

/** Sends the timer and stats to the home screen widget. While a session runs the widget counts down by itself. */
export function startWidgetSync(): () => void {
  if (!FocusGuard.available) return () => {};
  let last = '';
  const push = () => {
    const tm = useTimer.getState();
    const sessions = useStore.getState().sessions;
    const today = todayStr();
    const tasks = useStore.getState().tasks;
    const ctx = buildCtx();
    const info = levelInfo(xpOf({ ...ctx, sessions, tasks }, doneIds(ctx).length));
    const json = JSON.stringify({
      date: today, level: info.level, title: info.title, xp: info.xp, nextXp: info.to, levelPct: Math.round(info.pct * 100),
      running: tm.running, paused: !tm.running && (tm.left < tm.total || tm.pausedForUpdate), mode: tm.mode,
      pausedForUpdate: tm.pausedForUpdate,
      leftSec: tm.running ? 0 : tm.left, overSec: tm.pausedForUpdate ? tm.pausedForUpdateOver : tm.over,
      endAt: tm.running ? tm.endAt : 0,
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
