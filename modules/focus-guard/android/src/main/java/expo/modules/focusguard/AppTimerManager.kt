package expo.modules.focusguard

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Per-app usage timers with cooldowns that get longer each time: 10, 20, 30 ... up to 60 minutes.
 * The day's state is kept in SharedPreferences, so it survives a force close or a restart. Everything starts again at local midnight.
 */
object AppTimerManager {
    private const val PREFS = "focusguard_apptimers"

    data class State(val date: String, val usedSec: Int = 0, val cooldownUntil: Long = 0L, val strikeCount: Int = 0)

    /** Milliseconds not yet added up to a whole second, per app. */
    private val carry = HashMap<String, Long>()
    /** In-memory cache + last-persisted second so we don't flush SharedPreferences every second. */
    private val cache = HashMap<String, State>()
    private val savedSec = HashMap<String, Int>()
    private val dayFmt = ThreadLocal.withInitial { SimpleDateFormat("yyyy-MM-dd", Locale.US) }

    fun day(now: Long): String = dayFmt.get()!!.format(Date(now))
    fun cooldownMinutes(strike: Int): Int = minOf(60, strike * 10)
    private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    @Synchronized
    fun read(c: Context, pkg: String, now: Long): State {
        val today = day(now)
        cache[pkg]?.let { if (it.date == today) return it }
        val loaded = try {
            val o = JSONObject(prefs(c).getString(pkg, null) ?: return State(today).also { cache[pkg] = it; savedSec[pkg] = 0 })
            if (o.optString("date") != today) State(today)
            else State(today, o.optInt("usedSec"), o.optLong("cooldownUntil"), o.optInt("strikeCount"))
        } catch (_: Exception) { State(today) }
        cache[pkg] = loaded
        savedSec[pkg] = loaded.usedSec
        return loaded
    }

    private fun write(c: Context, pkg: String, s: State, force: Boolean = true) {
        cache[pkg] = s
        if (!force && s.usedSec - (savedSec[pkg] ?: 0) < 10) return
        savedSec[pkg] = s.usedSec
        prefs(c).edit().putString(pkg, JSONObject().put("date", s.date).put("usedSec", s.usedSec)
            .put("cooldownUntil", s.cooldownUntil).put("strikeCount", s.strikeCount).toString()).apply()
    }

    fun isInCooldown(c: Context, pkg: String, now: Long): Boolean = read(c, pkg, now).cooldownUntil > now

    /** Adds time spent in the app. When the window is used up, the next cooldown starts and the window begins again. */
    @Synchronized
    fun addUsage(c: Context, rule: AppTimerRule, deltaMs: Long, now: Long) {
        val s = read(c, rule.pkg, now)
        if (s.cooldownUntil > now) return
        val total = (carry[rule.pkg] ?: 0L) + deltaMs
        carry[rule.pkg] = total % 1000
        val add = (total / 1000).toInt()
        if (add <= 0) return
        val used = s.usedSec + add
        if (used < rule.limitMin * 60) { write(c, rule.pkg, s.copy(usedSec = used), force = false); return }
        val strike = s.strikeCount + 1
        carry.remove(rule.pkg)
        write(c, rule.pkg, State(s.date, 0, now + cooldownMinutes(strike) * 60_000L, strike))
    }

    fun statesJson(c: Context, cfg: Config, now: Long): String {
        val a = JSONArray()
        cfg.appTimers.forEach { r ->
            val s = read(c, r.pkg, now)
            a.put(JSONObject().put("pkg", r.pkg).put("usedSec", s.usedSec).put("limitSec", r.limitMin * 60)
                .put("strikeCount", s.strikeCount).put("cooldownUntil", if (s.cooldownUntil > now) s.cooldownUntil else 0L)
                .put("studyPaused", r.enabled && r.exemptStudy && StudyState.recentlyStudied(r.pkg, now)))
        }
        return a.toString()
    }
}
