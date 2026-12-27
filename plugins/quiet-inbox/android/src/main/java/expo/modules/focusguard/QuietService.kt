package expo.modules.focusguard

import android.app.Notification
import android.os.Build
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Holds notifications during a focus session. It asks Android to snooze them until the session ends, so they
 * all come back together and nothing is read, stored or sent. Calls, alarms and ongoing items are left alone.
 */
class QuietService : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null || Build.VERSION.SDK_INT < 26) return
        val n = sbn.notification
        if (sbn.isOngoing || !sbn.isClearable || sbn.packageName.startsWith("sse.world.focusflow")) return
        if (n.category == Notification.CATEGORY_CALL || n.category == Notification.CATEGORY_ALARM) return
        try {
            val config = CoreClient.config(this).config
            val now = System.currentTimeMillis()
            if (!config.focusRunning || !Rules.focusActive(config, now)) return
            val left = config.endAt - now
            if (left > 5000) snoozeNotification(sbn.key, left)
        } catch (_: Throwable) { /* never crash the listener */ }
    }
}
