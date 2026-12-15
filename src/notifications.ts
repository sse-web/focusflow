import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export async function setupNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('focus', { name: 'Focus sessions', importance: Notifications.AndroidImportance.HIGH });
  }
}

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
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: 'focus' },
    });
  } catch { return null; }
}

export async function cancel(id: string | null) {
  if (!id) return;
  try { await Notifications.cancelScheduledNotificationAsync(id); } catch { /* already gone */ }
}
