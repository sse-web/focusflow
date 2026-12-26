package expo.modules.focusguard

import android.app.AlarmManager
import android.app.PendingIntent
import android.app.WallpaperManager
import android.content.Context
import android.content.Intent
import org.json.JSONObject
import java.util.Calendar

/** Sets the countdown picture as the wallpaper and redraws it shortly after midnight. */
object CountdownWallpaper {
    private const val PREFS = "focusflow_wallpaper"
    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private fun load(ctx: Context): JSONObject? = try { prefs(ctx).getString("cfg", null)?.let { JSONObject(it) } } catch (_: Exception) { null }

    // ---------- setting the wallpaper ----------
    /** Draws and sets the wallpaper. Skips the work when the same picture was already set today, unless `force`. Returns "" or a problem. */
    fun applyIfNeeded(ctx: Context, force: Boolean): String {
        val cfg = load(ctx) ?: return "No countdown is set."
        val key = cfg.toString() + "|" + java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(java.util.Date())
        if (!force && prefs(ctx).getString("applied", "") == key) return ""
        return try {
            val s = CountdownRenderer.screen(ctx)
            val bmp = CountdownRenderer.render(ctx, cfg, s.x, s.y)
            val flags = when (cfg.optString("target")) {
                "home" -> WallpaperManager.FLAG_SYSTEM
                "lock" -> WallpaperManager.FLAG_LOCK
                else -> WallpaperManager.FLAG_SYSTEM or WallpaperManager.FLAG_LOCK
            }
            WallpaperManager.getInstance(ctx).setBitmap(bmp, null, true, flags)
            bmp.recycle()
            prefs(ctx).edit().putString("applied", key).apply()
            ""
        } catch (e: Throwable) { e.message ?: "Android would not set the wallpaper." }
    }

    /** Saves the settings, schedules the daily refresh, and sets the wallpaper now. */
    fun set(ctx: Context, json: String): String {
        JSONObject(json) // reject anything that is not valid
        prefs(ctx).edit().putString("cfg", json).remove("applied").apply()
        schedule(ctx)
        return applyIfNeeded(ctx, true)
    }

    /** Saves the settings and refreshes only if something changed or the day changed. Called whenever the app opens. */
    fun refresh(ctx: Context, json: String): String {
        val old = prefs(ctx).getString("cfg", null)
        if (old != json) prefs(ctx).edit().putString("cfg", json).apply()
        schedule(ctx)
        if (!JSONObject(json).optBoolean("auto", true)) return ""
        return applyIfNeeded(ctx, false)
    }

    fun clear(ctx: Context) {
        prefs(ctx).edit().clear().apply()
        schedule(ctx)
    }

    private fun pending(ctx: Context): PendingIntent =
        PendingIntent.getBroadcast(ctx, 41, Intent(ctx, WallpaperReceiver::class.java).setAction(WallpaperReceiver.ACTION), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    /** One alarm for 00:05 tomorrow (or today, if that time has not come yet). The receiver sets the next one after it runs. */
    fun schedule(ctx: Context) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val cfg = load(ctx)
        // Keep going until the day after the exam, so the last picture can say "done".
        if (cfg == null || !cfg.optBoolean("auto", true) || CountdownRenderer.lastDaysLeft(cfg) < -1) { am.cancel(pending(ctx)); return }
        val next = Calendar.getInstance().apply { set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 5); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }
        if (next.timeInMillis <= System.currentTimeMillis()) next.add(Calendar.DAY_OF_YEAR, 1)
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.timeInMillis, pending(ctx))
    }
}
