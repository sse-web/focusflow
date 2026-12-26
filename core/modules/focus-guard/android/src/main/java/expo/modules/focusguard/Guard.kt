package expo.modules.focusguard

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import android.provider.Telephony
import android.view.inputmethod.InputMethodManager
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class Schedule(val days: Set<Int>, val start: Int, val end: Int, val enabled: Boolean, val name: String = "", val bedtime: Boolean = false)

data class AppTimerRule(val pkg: String, val limitMin: Int, val enabled: Boolean, val exemptStudy: Boolean)
data class ScrollLimit(val enabled: Boolean = false, val dailyLimit: Int = 100, val apps: Set<String> = emptySet())

data class Config(
    val enabled: Boolean, val allowOnly: Boolean, val blocked: Set<String>, val allowed: Set<String>,
    val strict: Boolean, val focusActive: Boolean, val focusRunning: Boolean, val endAt: Long, val schedules: List<Schedule>,
    val totalSec: Int = 0, val unlock: String = "off", val sites: Set<String> = emptySet(), val adult: Boolean = false,
    val appTimers: List<AppTimerRule> = emptyList(), val studyKeywords: List<String> = emptyList(), val studyChannels: List<String> = emptyList(),
    val scrollLimit: ScrollLimit = ScrollLimit(), val labels: Map<String, String> = emptyMap()
) {
    /** Text for the native screens in the app's language, sent by the app. */
    fun label(key: String, fallback: String): String = labels[key]?.takeIf { it.isNotBlank() } ?: fallback
    fun timerFor(pkg: String): AppTimerRule? = appTimers.firstOrNull { it.enabled && it.pkg == pkg }
}

/** All blocking rules. The JavaScript side only writes a JSON config; this code decides on its own, even if the app is closed. */
object Guard {
    private const val PREFS = "focusguard"

    fun saveConfig(c: Context, json: String) { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("config", json).apply() }
    fun rawConfig(c: Context): String? = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("config", null)

    fun parse(raw: String?): Config = Rules.parse(raw)
    fun subText(c: Config, now: Long) = Rules.subText(c, now)
    fun progress(c: Config, now: Long) = Rules.progress(c, now)
    fun focusActive(c: Config, now: Long) = Rules.focusActive(c, now)
    fun activeSchedule(c: Config, cal: Calendar = Calendar.getInstance()) = Rules.activeSchedule(c, cal)

    @Suppress("DEPRECATION")
    fun usageGranted(c: Context): Boolean {
        val ops = c.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        return ops.checkOpNoThrow("android:get_usage_stats", Process.myUid(), c.packageName) == AppOpsManager.MODE_ALLOWED
    }

    fun shouldBlock(pkg: String, c: Config, ignored: Set<String>, allowed: Set<String>, strictSet: Set<String>, now: Long): Boolean {
        if (!c.enabled || pkg in ignored) return false
        if (focusActive(c, now)) {
            if (c.strict && pkg in strictSet) return true
            if (pkg in allowed) return false
            return if (c.allowOnly) pkg !in c.allowed else pkg in c.blocked
        }
        if (activeSchedule(c) != null && pkg !in allowed) return pkg in c.blocked
        return false
    }

    /** Windows that never change blocking state: system UI, keyboards, permission dialogs. */
    fun ignored(c: Context): Set<String> = buildSet {
        add("android"); add("com.android.systemui"); add("com.google.android.permissioncontroller"); add("com.android.permissioncontroller")
        runCatching { c.getSystemService(InputMethodManager::class.java).enabledInputMethodList.forEach { add(it.packageName) } }
    }

    /** Always usable during focus: this app, the home screen, phone, SMS, maps and emergency apps. */
    fun alwaysAllowed(c: Context): Set<String> = buildSet {
        add(c.packageName)
        add("com.android.emergency"); add("com.android.incallui"); add("com.android.phone"); add("com.android.server.telecom")
        val pm = c.packageManager
        fun resolve(i: Intent) = pm.resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName
        resolve(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME))?.let { add(it) }
        resolve(Intent(Intent.ACTION_DIAL))?.let { add(it) }
        resolve(Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0")))?.let { add(it) }
        runCatching { Telephony.Sms.getDefaultSmsPackage(c) }.getOrNull()?.let { add(it) }
    }

    /** In strict mode these stay blocked during focus, so blocking can't be switched off from Settings. */
    fun strictBlocked(c: Context): Set<String> = buildSet {
        add("com.android.settings"); add("com.google.android.packageinstaller"); add("com.android.packageinstaller")
        runCatching { c.packageManager.resolveActivity(Intent(Settings.ACTION_SETTINGS), PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName }
            .getOrNull()?.let { add(it) }
    }

    fun ensureRunning(c: Context) {
        val cfg = parse(rawConfig(c))
        if (!cfg.enabled || !usageGranted(c) || !Settings.canDrawOverlays(c)) return
        val i = Intent(c, GuardService::class.java)
        try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i) } catch (_: Exception) {}
    }

    private fun today() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    /** Counts the block per day and keeps the last 600 events (app, time) for the usage insights. */
    fun recordBlock(c: Context, pkg: String, label: String) {
        val p = c.getSharedPreferences("focusguard_blocks", Context.MODE_PRIVATE)
        val k = today()
        p.edit().putInt(k, p.getInt(k, 0) + 1).apply()
        val ev = c.getSharedPreferences("focusguard_events", Context.MODE_PRIVATE)
        val arr = try { JSONArray(ev.getString("list", "[]")) } catch (e: Exception) { JSONArray() }
        arr.put(JSONObject().put("p", pkg).put("l", label).put("t", System.currentTimeMillis()))
        val keep = JSONArray()
        for (i in maxOf(0, arr.length() - 600) until arr.length()) keep.put(arr.get(i))
        ev.edit().putString("list", keep.toString()).apply()
    }

    fun blockEventsJson(c: Context): String =
        c.getSharedPreferences("focusguard_events", Context.MODE_PRIVATE).getString("list", "[]") ?: "[]"

    private const val UNLOCKS = "focusguard_unlocks"

    fun isUnlocked(c: Context, pkg: String, now: Long): Boolean =
        c.getSharedPreferences(UNLOCKS, Context.MODE_PRIVATE).getLong(pkg, 0L) > now

    /** Lets one app through for a few minutes. Refused while a strict focus session is active. */
    fun grantUnlock(c: Context, pkg: String, minutes: Int): Boolean {
        val now = System.currentTimeMillis()
        val cfg = parse(rawConfig(c))
        if (cfg.unlock == "off" || (cfg.strict && focusActive(cfg, now))) return false
        val p = c.getSharedPreferences(UNLOCKS, Context.MODE_PRIVATE)
        val e = p.edit()
        p.all.forEach { (k, v) -> if (v is Long && v <= now) e.remove(k) }
        e.putLong(pkg, now + minutes.coerceIn(1, 60) * 60_000L).apply()
        return true
    }

    fun blockCountsJson(c: Context): String {
        val o = JSONObject()
        c.getSharedPreferences("focusguard_blocks", Context.MODE_PRIVATE).all.forEach { (k, v) -> if (v is Int) o.put(k, v) }
        return o.toString()
    }
}
