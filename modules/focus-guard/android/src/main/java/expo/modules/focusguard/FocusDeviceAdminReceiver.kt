package expo.modules.focusguard

import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent

/**
 * Lightweight Device Administrator used solely to prevent uninstalling FocusFlow directly
 * from the home screen launcher icon (long-press -> Uninstall) during strict focus sessions.
 * Requests zero invasive device-wipe or lock policies.
 */
class FocusDeviceAdminReceiver : DeviceAdminReceiver() {
    override fun onDisableRequested(context: Context, intent: Intent): CharSequence =
        "FocusFlow uninstall protection is active. Finish your focus session or use your uninstall code first."

    companion object {
        fun component(ctx: Context) = ComponentName(ctx, FocusDeviceAdminReceiver::class.java)

        fun isActive(ctx: Context): Boolean = try {
            val dpm = ctx.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
            dpm.isAdminActive(component(ctx))
        } catch (_: Exception) {
            false
        }

        fun request(ctx: Context) {
            try {
                val i = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
                    putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, component(ctx))
                    putExtra(
                        DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                        "Prevents uninstalling FocusFlow from the home screen icon while a strict focus session is active."
                    )
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                ctx.startActivity(i)
            } catch (_: Exception) {}
        }

        fun remove(ctx: Context) {
            try {
                val dpm = ctx.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
                val c = component(ctx)
                if (dpm.isAdminActive(c)) dpm.removeActiveAdmin(c)
            } catch (_: Exception) {}
        }
    }
}
