package expo.modules.focusguard

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** Says what the plugin does and reads, and takes the user to the setting that switches it on. */
class SetupActivity : Activity() {
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val meta = packageManager.getApplicationInfo(packageName, android.content.pm.PackageManager.GET_META_DATA).metaData
        val access = meta?.getBoolean("focusflow.accessibility") == true
        val pad = (24 * resources.displayMetrics.density).toInt()
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(pad, pad * 2, pad, pad) }
        col.addView(TextView(this).apply { textSize = 24f; text = applicationInfo.loadLabel(packageManager) })
        col.addView(TextView(this).apply { textSize = 16f; setPadding(0, pad, 0, pad); setText(meta?.getInt("focusflow.disclosure") ?: 0) })
        fun button(label: String, intent: Intent) = col.addView(Button(this).apply { text = label; setOnClickListener { startActivity(intent) } })
        if (access) {
            button("I agree. Open Accessibility settings", Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            button("Setting greyed out? Open app info", Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
        }
        if (meta?.getBoolean("focusflow.notifications") == true) {
            button("I agree. Open Notification access", Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"))
            button("Setting greyed out? Open app info", Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
        }
        setContentView(ScrollView(this).apply { addView(col) })
    }
}
