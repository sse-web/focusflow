package expo.modules.focusguard

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Restarts the guard after a reboot so schedules and unfinished sessions keep working. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        // Also after an app update, so timers and schedules carry on without the app being opened.
        if (i.action == Intent.ACTION_BOOT_COMPLETED || i.action == Intent.ACTION_MY_PACKAGE_REPLACED) Guard.ensureRunning(c)
        // Alarms are cleared by a restart and by an app update, so set the countdown wallpaper's alarm again.
        if (i.action == Intent.ACTION_BOOT_COMPLETED || i.action == Intent.ACTION_MY_PACKAGE_REPLACED) CountdownWallpaper.schedule(c)
    }
}
