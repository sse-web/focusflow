package sse.focusflow.app.data

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

fun SessionEntity.day(): LocalDate = Instant.ofEpochMilli(startedAt).atZone(ZoneId.systemDefault()).toLocalDate()

/** Consecutive days (ending today, or yesterday if nothing yet today) with at least one focus session. */
fun streakDays(sessions: List<SessionEntity>): Int {
    val days = sessions.map { it.day() }.toSet()
    var d = LocalDate.now()
    if (d !in days) d = d.minusDays(1)
    var n = 0
    while (d in days) { n++; d = d.minusDays(1) }
    return n
}

/** Daily focus goal in minutes. */
object Goal {
    val minutes = MutableStateFlow(120)
    private var prefs: SharedPreferences? = null
    fun init(c: Context) { prefs = c.getSharedPreferences("goal", Context.MODE_PRIVATE); minutes.value = prefs!!.getInt("minutes", 120) }
    fun set(v: Int) { minutes.value = v; prefs?.edit()?.putInt("minutes", v)?.apply() }
}

/** How many times the block screen appeared, per day (yyyy-MM-dd). */
object BlockStats {
    val counts = MutableStateFlow<Map<String, Int>>(emptyMap())
    private var prefs: SharedPreferences? = null
    fun init(c: Context) {
        prefs = c.getSharedPreferences("blocks", Context.MODE_PRIVATE)
        counts.value = prefs!!.all.filterValues { it is Int }.mapValues { it.value as Int }
    }
    fun record() {
        val k = LocalDate.now().toString()
        val n = (counts.value[k] ?: 0) + 1
        counts.value = counts.value + (k to n)
        prefs?.edit()?.putInt(k, n)?.apply()
    }
}
