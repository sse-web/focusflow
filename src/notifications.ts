import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useSettings } from './settings';

export async function setupNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: useSettings.getState().sound, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
    // Android fixes a channel's sound and vibration once created, so there is one channel per combination.
    for (const snd of [1, 0]) for (const vib of [1, 0]) {
      await Notifications.setNotificationChannelAsync(`focus-${snd}${vib}`, {
        name: `Focus sessions (${snd ? 'sound' : 'silent'}${vib ? ', vibration' : ''})`,
        importance: Notifications.AndroidImportance.HIGH,
        sound: snd ? 'default' : null, enableVibrate: !!vib, vibrationPattern: vib ? [0, 250, 250, 250] : undefined,
      });
    }
  }
}

const channelId = () => { const st = useSettings.getState(); return `focus-${st.sound ? 1 : 0}${st.vibrate ? 1 : 0}`; };

export async function ensurePermission() {
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted) await Notifications.requestPermissionsAsync();
  } catch { /* the timer still works without notifications */ }
}

/** Schedules a notification for a point in time. It still fires if the app is closed. */
export async function scheduleAt(at: number, title: string, body: string): Promise<string | null> {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: useSettings.getState().sound },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: channelId() },
    });
  } catch { return null; }
}

export async function cancel(id: string | null) {
  if (!id) return;
  try { await Notifications.cancelScheduledNotificationAsync(id); } catch { /* already gone */ }
}
