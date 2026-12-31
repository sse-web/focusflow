import { useExtras } from './extras/store';
import { isBuiltinOn } from './plugins/useBuiltin';
import { isFull } from './edition';
import { FocusGuard } from '../modules/focus-guard';
import { translate } from './i18n';
import { useSettings } from './settings';
import { useShield } from './shield';
import { focusActive, useTimer } from './timer';

/** The rules the native guard needs, as JSON. The guard applies them itself, even when the app is closed. */
function buildConfig(): string {
  const sh = useShield.getState();
  const tm = useTimer.getState();
  // While installing an in-app update, temporarily suspend focus lock/uninstall guard so Android's installer is not blocked.
  const active = !tm.pausedForUpdate && focusActive(tm);
  // Lockdown is "only allowed apps" with nothing extra allowed, for as long as the session lasts.
  const lockdown = isBuiltinOn('focusmodes') && useExtras.getState().modes.lockdown && active;
  return JSON.stringify({
    enabled: sh.enabled,
    allowOnly: lockdown || sh.mode === 'ALLOW_ONLY',
    blocked: sh.blocked,
    allowed: lockdown ? [] : sh.allowed,
    strict: sh.strict,
    protectUntil: !tm.pausedForUpdate && sh.strict && tm.running && tm.mode === 'focus' && !tm.over && sh.uninstallOkUntil < tm.endAt ? tm.endAt : 0,
    focus: { active, running: tm.running, targetAt: tm.endAt, endAt: tm.endAt + Math.max(0, 43200 - tm.total) * 1000, total: tm.total },
    unlock: sh.unlockMode,
    sites: isFull && sh.webOn ? sh.sites : [],
    adult: isFull && sh.adultOn,
    appTimers: isBuiltinOn('timelock') ? sh.appTimers : [],
    studyKeywords: isFull ? sh.studyKeywords : [],
    studyChannels: isFull ? sh.studyChannels : [],
    words: isFull && sh.webOn ? sh.words : [],
    scrollLimit: { ...sh.scrollLimit, enabled: isFull && sh.scrollLimit.enabled },
    labels: {
      timerHeading: translate('native.timerHeading'), strike: translate('native.strike'), shortsHeading: translate('native.shortsHeading'),
      shortsTitle: translate('native.shortsTitle'), shortsMsg: translate('native.shortsMsg'), goBack: translate('native.goBack'), openApp: translate('native.openApp'),
      focusHeading: translate('native.focusHeading'), bedtimeHeading: translate('native.bedtimeHeading'), scheduleHeading: translate('native.scheduleHeading'),
      bedtimeMsg: translate('native.bedtimeMsg'), focusMsg: translate('native.focusMsg'), timeLeft: translate('native.timeLeft'), blockedBy: translate('native.blockedBy'),
    },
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
  const d = useExtras.subscribe(push);
  const c = useSettings.subscribe(() => { push(); syncDnd(); }); // a new language changes the words on the native screens
  return () => { a(); b(); c(); d(); FocusGuard.setDnd(false); };
}
