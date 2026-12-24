package expo.modules.focusguard

import android.content.Context
import org.json.JSONObject

/**
 * Counts swipes to a new short video, per day and per app. Only the numbers are saved.
 * To tell one video from the next it compares a hash of the caption area, held in memory only.
 */
object ScrollCounter {
    private const val PREFS = "focusguard_scrolls"
    private const val DEBOUNCE_MS = 700L

    private var pkg = ""
    private var signature = 0 // 0 = the caption could not be read
    private var index = -1
    private var lastCountAt = 0L

    /** {"date", "total", "byPkg"} for today. A new day starts at zero. */
    @Synchronized
    fun stats(c: Context): JSONObject {
        val today = AppTimerManager.day(System.currentTimeMillis())
        val saved = try { JSONObject(c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("day", "{}") ?: "{}") } catch (_: Exception) { JSONObject() }
        return if (saved.optString("date") == today) saved else JSONObject().put("date", today).put("total", 0).put("byPkg", JSONObject())
    }

    fun total(c: Context): Int = stats(c).optInt("total")

    /** The video now resting on screen, seen while no swipe is under way. */
    fun observe(p: String, sig: Int) {
        if (p != pkg) { pkg = p; signature = sig; index = -1 } else if (sig != 0) signature = sig
    }

    /** Called once the screen has settled after a vertical swipe of the feed. */
    fun swiped(c: Context, p: String, sig: Int, idx: Int, now: Long) {
        val samePkg = p == pkg
        val newIndex = idx >= 0 && index >= 0 && idx != index
        val newText = sig != 0 && signature != 0 && sig != signature
        // Nothing readable to compare: trust the feed's own swipe.
        val unknown = (sig == 0 || signature == 0) && (idx < 0 || index < 0)
        pkg = p
        if (sig != 0) signature = sig
        if (idx >= 0) index = idx
        if (!samePkg || !(newIndex || newText || unknown) || now - lastCountAt < DEBOUNCE_MS) return
        lastCountAt = now
        add(c, p)
    }

    fun leave() { pkg = ""; signature = 0; index = -1 }

    @Synchronized
    private fun add(c: Context, p: String) {
        val o = stats(c)
        val by = o.optJSONObject("byPkg") ?: JSONObject()
        by.put(p, by.optInt(p) + 1)
        o.put("total", o.optInt("total") + 1).put("byPkg", by)
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("day", o.toString()).apply()
    }
}
