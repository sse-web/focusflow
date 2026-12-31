package expo.modules.focusguard

import org.json.JSONObject
import java.util.Calendar

data class Schedule(val days: Set<Int>, val start: Int, val end: Int, val enabled: Boolean, val name: String = "", val bedtime: Boolean = false)

data class AppTimerRule(val pkg: String, val limitMin: Int, val enabled: Boolean, val exemptStudy: Boolean)
data class ScrollLimit(val enabled: Boolean = false, val dailyLimit: Int = 100, val apps: Set<String> = emptySet())

data class Config(
    val enabled: Boolean, val allowOnly: Boolean, val blocked: Set<String>, val allowed: Set<String>,
    val strict: Boolean, val focusActive: Boolean, val focusRunning: Boolean, val endAt: Long, val targetAt: Long = 0L, val schedules: List<Schedule>,
    val totalSec: Int = 0, val unlock: String = "off", val sites: Set<String> = emptySet(), val adult: Boolean = false,
    val appTimers: List<AppTimerRule> = emptyList(), val studyKeywords: List<String> = emptyList(), val studyChannels: List<String> = emptyList(), val words: List<String> = emptyList(),
    val scrollLimit: ScrollLimit = ScrollLimit(), val labels: Map<String, String> = emptyMap(),
    val protectUntil: Long = 0L
) {
    /** Text for the native screens in the app's language, sent by the app. */
    fun label(key: String, fallback: String): String = labels[key]?.takeIf { it.isNotBlank() } ?: fallback
    fun timerFor(pkg: String): AppTimerRule? = appTimers.firstOrNull { it.enabled && it.pkg == pkg }
}

/** Parsing and time rules shared by Core and the plugins. No storage, no permissions. */
object Rules {
    fun parse(raw: String?): Config = try {
        val o = JSONObject(raw ?: "{}")
        fun strings(k: String): Set<String> { val a = o.optJSONArray(k) ?: return emptySet(); return (0 until a.length()).map { a.getString(it) }.toSet() }
        val f = o.optJSONObject("focus")
        val sch = o.optJSONArray("schedules")
        fun list(k: String): List<String> { val a = o.optJSONArray(k) ?: return emptyList(); return (0 until a.length()).map { a.getString(it) } }
        val timers = o.optJSONArray("appTimers")
        val sl = o.optJSONObject("scrollLimit")
        val lb = o.optJSONObject("labels")
        Config(
            enabled = o.optBoolean("enabled", false), allowOnly = o.optBoolean("allowOnly", true),
            blocked = strings("blocked"), allowed = strings("allowed"), strict = o.optBoolean("strict", false), protectUntil = o.optLong("protectUntil", 0L),
            focusActive = f?.optBoolean("active", false) ?: false, focusRunning = f?.optBoolean("running", false) ?: false,
            endAt = f?.optLong("endAt", 0L) ?: 0L, targetAt = f?.optLong("targetAt", 0L) ?: 0L, totalSec = f?.optInt("total", 0) ?: 0, unlock = o.optString("unlock", "off"), sites = strings("sites"), adult = o.optBoolean("adult", false),
            appTimers = if (timers == null) emptyList() else (0 until timers.length()).mapNotNull { i ->
                val t = timers.optJSONObject(i) ?: return@mapNotNull null
                AppTimerRule(t.optString("pkg"), t.optInt("limitMin", 15).coerceAtLeast(1), t.optBoolean("enabled", true), t.optBoolean("exemptStudy", false))
            },
            studyKeywords = list("studyKeywords"), studyChannels = list("studyChannels"), words = list("words"),
            scrollLimit = if (sl == null) ScrollLimit() else {
                val a = sl.optJSONArray("apps")
                ScrollLimit(sl.optBoolean("enabled", false), sl.optInt("dailyLimit", 100).coerceAtLeast(1),
                    if (a == null) emptySet() else (0 until a.length()).map { a.getString(it) }.toSet())
            },
            labels = if (lb == null) emptyMap() else lb.keys().asSequence().associateWith { lb.optString(it) },
            schedules = if (sch == null) emptyList() else (0 until sch.length()).map { i ->
                val s = sch.getJSONObject(i); val d = s.getJSONArray("days")
                Schedule((0 until d.length()).map { d.getInt(it) }.toSet(), s.getInt("start"), s.getInt("end"), s.optBoolean("enabled", true), s.optString("name", ""), s.optBoolean("bedtime", false))
            }
        )
    } catch (e: Exception) { Config(false, true, emptySet(), emptySet(), false, false, false, 0L, 0L, emptyList()) }

    /** Text under the countdown on the block screen. Counts up automatically once targetAt passes. */
    fun subText(c: Config, now: Long): String {
        if (focusActive(c, now)) {
            if (!c.focusRunning) return "paused"
            val target = if (c.targetAt > 0L) c.targetAt else c.endAt
            if (now >= target) {
                val over = ((now - target) / 1000).toInt().coerceAtLeast(0)
                return "+%02d:%02d overtime".format(over / 60, over % 60)
            }
            val s = ((target - now) / 1000).toInt().coerceAtLeast(0)
            return "%02d:%02d left".format(s / 60, s % 60)
        }
        val sc = activeSchedule(c) ?: return ""
        return "until %02d:%02d".format(sc.end / 60, sc.end % 60)
    }

    fun progress(c: Config, now: Long): Float {
        if (!focusActive(c, now) || !c.focusRunning || c.totalSec <= 0) return 1f
        val target = if (c.targetAt > 0L) c.targetAt else c.endAt
        if (now >= target) return 1f
        return (((target - now) / 1000f) / c.totalSec).coerceIn(0f, 1f)
    }

    /** A session counts as active while it runs, and while it is paused part-way through. */
    fun focusActive(c: Config, now: Long) = c.focusActive && (!c.focusRunning || now < c.endAt)

    /** days: 1 = Monday ... 7 = Sunday. A range with end < start runs past midnight. */
    fun activeSchedule(c: Config, cal: Calendar = Calendar.getInstance()): Schedule? {
        val dow = ((cal.get(Calendar.DAY_OF_WEEK) + 5) % 7) + 1
        val prev = if (dow == 1) 7 else dow - 1
        val m = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
        return c.schedules.firstOrNull { s ->
            s.enabled && (
                if (s.start <= s.end) (dow in s.days && m >= s.start && m < s.end)
                else ((dow in s.days && m >= s.start) || (prev in s.days && m < s.end))
            )
        }
    }
}
