import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';
import { translate } from './i18n';
import { useSettings } from './settings';
import { useShield } from './shield';
import { minutesOn, streakDays } from './stats';
import { useStore } from './store';
import { todayStr } from './util/date';

const DAILY = 'ff-daily';
const SAVER = 'ff-saver';
const WIND = 'ff-winddown';
const REPORT = 'ff-report';

async function cancelId(id: string) { try { await Notifications.cancelScheduledNotificationAsync(id); } catch { /* not scheduled */ } }

/**
 * Daily reminder: repeats every day at the chosen time.
 * Streak saver: one notification at 9 pm. It is re-planned whenever a session is logged, so it only fires
 * on a day with no session, and only while the user has a streak to lose.
 */
export async function refreshReminders() {
  const st = useSettings.getState();
  try {
    await cancelId(DAILY);
    await cancelId(SAVER);
    await cancelId(WIND);
    await cancelId(REPORT);
    if (st.reportOn) {
      await Notifications.scheduleNotificationAsync({
        identifier: REPORT,
        content: { title: translate('rep.title'), body: translate('rep.body'), data: { open: 'report' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 19, minute: 0, channelId: 'reminders' },
      });
    }
    if (st.reminderOn) {
      await Notifications.scheduleNotificationAsync({
        identifier: DAILY,
        content: { title: translate('rem.title'), body: translate('rem.body') },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: st.reminderH, minute: st.reminderM, channelId: 'reminders' },
      });
    }
    const bt = useShield.getState().bedtime;
    if (bt.on && bt.windDownMin > 0) {
      const at = (bt.startMin - bt.windDownMin + 1440) % 1440;
      await Notifications.scheduleNotificationAsync({
        identifier: WIND,
        content: { title: translate('wind.title'), body: translate('wind.body').replace('{m}', String(bt.windDownMin)) },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: Math.floor(at / 60), minute: at % 60, channelId: 'reminders' },
      });
    }
    if (st.saverOn) {
      const sessions = useStore.getState().sessions;
      const today = todayStr();
      if (streakDays(sessions, today) >= 1) {
        const at = new Date();
        at.setHours(21, 0, 0, 0);
        if (minutesOn(sessions, today) > 0 || at.getTime() <= Date.now()) at.setDate(at.getDate() + 1);
        await Notifications.scheduleNotificationAsync({
          identifier: SAVER,
          content: { title: translate('sav.title'), body: translate('sav.body') },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'reminders' },
        });
      }
    }
  } catch { /* reminders are a convenience; the app works without them */ }
}

/** Re-plans reminders on start, when the app returns to the foreground, and when sessions or settings change. */
export function startReminderSync(): () => void {
  let key = '';
  let timer: ReturnType<typeof setTimeout> | null = null;
  const check = () => {
    const s = useSettings.getState();
    const b = useShield.getState().bedtime;
    const k = [s.reportOn, b.on, b.startMin, b.windDownMin, useStore.getState().sessions.length, s.reminderOn, s.reminderH, s.reminderM, s.saverOn, s.lang, todayStr()].join('|');
    if (k === key) return;
    key = k;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { void refreshReminders(); }, 600);
  };
  check();
  const a = useStore.subscribe(check);
  const b = useSettings.subscribe(check);
  const d = useShield.subscribe(check);
  const c = AppState.addEventListener('change', (st) => { if (st === 'active') check(); });
  return () => { a(); b(); d(); c.remove(); if (timer) clearTimeout(timer); };
}
