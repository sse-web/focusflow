import { FocusGuard } from '../modules/focus-guard';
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
    schedules: sh.schedules.map((s) => ({ days: s.days, start: s.startMin, end: s.endMin, enabled: s.enabled })),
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
  const a = useShield.subscribe(push);
  const b = useTimer.subscribe(push);
  return () => { a(); b(); };
}
