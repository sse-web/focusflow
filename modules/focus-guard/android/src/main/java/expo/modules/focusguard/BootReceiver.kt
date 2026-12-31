package expo.modules.focusguard

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Restarts the guard after a reboot or app update so schedules and unfinished sessions keep working. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val replaced = i.action == Intent.ACTION_MY_PACKAGE_REPLACED
        val booted = i.action == Intent.ACTION_BOOT_COMPLETED
        if (replaced) {
            Updater.onPackageReplaced(c)
            FocusWidget.resumeAfterUpdate(c)
        }
        // Also after an app update, so timers and schedules carry on without the app being opened.
        if (booted || replaced) Guard.ensureRunning(c)
        // Alarms are cleared by a restart and by an app update, so set the countdown wallpaper's alarm again.
        if (booted || replaced) CountdownWallpaper.schedule(c)
    }
}
