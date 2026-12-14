package sse.focusflow.app.focus

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow

enum class Mode { FOCUS, BREAK }

data class TimerState(
    val mode: Mode = Mode.FOCUS,
    val totalSec: Int = 1500,
    val leftSec: Int = 1500,
    val running: Boolean = false,
    val endAt: Long = 0L
)

/** Single source of truth for the timer. The foreground service mutates it; the UI only observes it. */
object FocusEngine {
    val state = MutableStateFlow(TimerState())
    val activeTaskId = MutableStateFlow<String?>(null)
    val focusMin = MutableStateFlow(25)
    val breakMin = MutableStateFlow(5)
    val message = MutableStateFlow<String?>(null)
    private var prefs: SharedPreferences? = null

    fun init(c: Context) {
        prefs = c.getSharedPreferences("focusflow", Context.MODE_PRIVATE)
        focusMin.value = prefs!!.getInt("focus", 25)
        breakMin.value = prefs!!.getInt("brk", 5)
        reset(Mode.FOCUS)
    }

    fun reset(m: Mode) {
        val t = (if (m == Mode.FOCUS) focusMin.value else breakMin.value) * 60
        state.value = TimerState(m, t, t, false, 0L)
    }

    fun setDurations(f: Int? = null, b: Int? = null) {
        if (state.value.running) return
        f?.let { focusMin.value = it }
        b?.let { breakMin.value = it }
        prefs?.edit()?.putInt("focus", focusMin.value)?.putInt("brk", breakMin.value)?.apply()
        val s = state.value
        if (s.leftSec == s.totalSec) reset(s.mode)
    }
}
