package expo.modules.focusguard

import android.app.NotificationManager
import android.content.Context

/** Turns on "priority only" Do Not Disturb during focus and restores the user's previous setting afterwards. */
object Dnd {
    private const val PREFS = "focusflow_dnd"
    private fun nm(ctx: Context) = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    fun granted(ctx: Context) = nm(ctx).isNotificationPolicyAccessGranted

    fun set(ctx: Context, on: Boolean) {
        val m = nm(ctx)
        if (!m.isNotificationPolicyAccessGranted) return
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (on) {
            if (!prefs.contains("prev")) prefs.edit().putInt("prev", m.currentInterruptionFilter).apply()
            // Priority mode still lets alarms and starred contacts through; "total silence" would not.
            m.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
        } else if (prefs.contains("prev")) {
            m.setInterruptionFilter(prefs.getInt("prev", NotificationManager.INTERRUPTION_FILTER_ALL))
            prefs.edit().remove("prev").apply()
        }
    }
}
