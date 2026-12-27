package expo.modules.focusguard

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build

/** Receives Android's answer to the install: asks the user to confirm when needed, and remembers failures. */
class UpdateReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val plugin = intent.getBooleanExtra("plugin", false) // a plugin install must not change the app's own update state
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, -1)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                val confirm = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                else @Suppress("DEPRECATION") intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                if (confirm != null) ctx.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            PackageInstaller.STATUS_SUCCESS -> if (!plugin) { Updater.record(ctx, "success", null); Updater.clearFiles(ctx) } else Unit
            else -> if (!plugin) Updater.record(ctx, "failed", intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "Android could not install the update.") else Unit
        }
    }

    companion object { const val ACTION = "expo.modules.focusguard.INSTALL_RESULT" }
}
