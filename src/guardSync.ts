import { FocusGuard } from '../modules/focus-guard';
import { useSettings } from './settings';
import { isFull } from './edition';
import { useShield } from './shield';
import { focusActive, useTimer } from './timer';

/** The rules the native guard needs, as JSON. The guard applies them itself, even when the app is closed. */
function buildConfig(): string {
  const sh = useShield.getState();
  const tm = useTimer.getState();
  return JSON.stringify({
    enabled: sh.enabled,
    allowOnly: sh.mode === 'ALLOW_ONLY',
    blocked: sh.blocked,
    allowed: sh.allowed,
    strict: sh.strict,
    focus: { active: focusActive(tm), running: tm.running, endAt: tm.endAt, total: tm.total },
    unlock: sh.unlockMode,
    sites: isFull && sh.webOn ? sh.sites : [],
    adult: isFull && sh.adultOn,
    // Bedtime mode is sent as one more nightly schedule, so the native guard needs no extra rules for it.
    schedules: [
      ...sh.schedules.map((s) => ({ days: s.days, start: s.startMin, end: s.endMin, enabled: s.enabled, name: s.name })),
      ...(sh.bedtime.on ? [{ days: [1, 2, 3, 4, 5, 6, 7], start: sh.bedtime.startMin, end: sh.bedtime.endMin, enabled: true, name: 'Bedtime', bedtime: true }] : []),
    ],
  });
}

/** Pushes the config to the native guard now, and again whenever settings or the timer change. */
export function startGuardSync(): () => void {
  if (!FocusGuard.available) return () => {};
  let last = '';
  const push = () => {
    const json = buildConfig();
    if (json !== last) { last = json; FocusGuard.setConfig(json); }
  };
  push();

  // Do Not Disturb follows the running focus session. The first call also restores a setting left over from a session that ended while the app was closed.
  let dndOn: boolean | null = null;
  const syncDnd = () => {
    const want = useSettings.getState().dnd && useTimer.getState().running && useTimer.getState().mode === 'focus';
    if (want !== dndOn) { dndOn = want; FocusGuard.setDnd(want); }
  };
  syncDnd();

  const a = useShield.subscribe(push);
  const b = useTimer.subscribe(() => { push(); syncDnd(); });
  const c = useSettings.subscribe(syncDnd);
  return () => { a(); b(); c(); FocusGuard.setDnd(false); };
}
