package expo.modules.focusguard

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject

/** What Core knows about the installed plugins. */
object Plugins {
    private val ALL = listOf("shield" to Bridge.SHIELD, "reels" to Bridge.REELS, "wallpaper" to Bridge.WALLPAPER)

    fun statusJson(c: Context): String {
        val out = JSONArray()
        // The system's list of switched-on services, read by its setting name.
        val services = Settings.Secure.getString(c.contentResolver, "enabled_accessibility_services") ?: ""
        for ((id, pkg) in ALL) {
            val pi = try { c.packageManager.getPackageInfo(pkg, 0) } catch (_: Exception) { null }
            val trusted = pi != null && Bridge.trusted(c, pkg)
            val code = pi?.let { if (Build.VERSION.SDK_INT >= 28) it.longVersionCode else @Suppress("DEPRECATION") it.versionCode.toLong() } ?: 0L
            val ready = trusted && (id == "wallpaper" || services.contains("$pkg/"))
            out.put(JSONObject().put("id", id).put("packageName", pkg).put("installed", pi != null).put("trusted", trusted)
                .put("ready", ready).put("versionName", pi?.versionName ?: "").put("versionCode", code))
        }
        return out.toString()
    }

    fun open(c: Context, pkg: String) {
        if (ALL.none { it.second == pkg }) return
        try {
            c.startActivity(Intent().setComponent(ComponentName(pkg, "expo.modules.focusguard.SetupActivity")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Exception) {}
    }

    /** Opens the app's system page, where Android offers Uninstall (and "Allow restricted settings"). */
    fun uninstall(c: Context, pkg: String) {
        if (ALL.none { it.second == pkg }) return
        c.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$pkg")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    fun wallpaper(c: Context, method: String, json: String): String {
        if (!Bridge.trusted(c, Bridge.WALLPAPER)) return if (method == "set") "Install the Exam Wallpaper plugin first." else ""
        return try {
            c.contentResolver.call(Uri.parse("content://${Bridge.WALLPAPER}.bridge"), method, json, null)?.getString("error") ?: ""
        } catch (e: Exception) { e.message ?: "The wallpaper plugin did not answer." }
    }

    fun saveScrolls(c: Context, json: String) {
        c.getSharedPreferences("focusguard_scrolls", Context.MODE_PRIVATE).edit().putString("day", json).apply()
    }

    fun scrollStats(c: Context): String {
        val today = AppTimerManager.day(System.currentTimeMillis())
        val saved = try { JSONObject(c.getSharedPreferences("focusguard_scrolls", Context.MODE_PRIVATE).getString("day", "{}") ?: "{}") } catch (_: Exception) { JSONObject() }
        val o = if (saved.optString("date") == today) saved else JSONObject().put("date", today).put("total", 0).put("byPkg", JSONObject())
        return o.put("limit", Guard.parse(Guard.rawConfig(c)).scrollLimit.dailyLimit).toString()
    }
}
