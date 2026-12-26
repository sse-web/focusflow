package expo.modules.focusguard

import android.content.Context
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock

/** An Accessibility plugin's side of the bridge. It only ever talks to the Full app. If Core is missing or not signed with our key, the plugin does nothing. */
object CoreClient {
    const val STUDY_YES = "yes"
    const val STUDY_NO = "no"
    const val STUDY_HOLD = "hold"
    const val STUDY_CLEAR = "clear"

    class State(val config: Config, val blocking: String, val guard: Boolean)

    private val uri = Uri.parse("content://${Bridge.authority(Bridge.CORE_FULL)}")
    private var cached: State? = null
    private var cachedAt = 0L
    private var raw: String? = null
    private var parsed: Config = Rules.parse(null)

    private fun call(c: Context, method: String, arg: String? = null, extras: Bundle? = null): Bundle? = try {
        if (Bridge.trusted(c, Bridge.CORE_FULL)) c.contentResolver.call(uri, method, arg, extras) else null
    } catch (_: Exception) { null }

    /** Accessibility events arrive many times a second, so the answer is reused for a quarter of a second. */
    @Synchronized
    fun config(c: Context): State {
        val now = SystemClock.elapsedRealtime()
        cached?.let { if (now - cachedAt < 250L) return it }
        val b = call(c, "config")
        val json = b?.getString("json")
        if (json != raw) { raw = json; parsed = Rules.parse(json) }
        return State(parsed, b?.getString("blocking") ?: "", b?.getBoolean("guard") ?: false).also { cached = it; cachedAt = now }
    }

    fun isBlocked(c: Context, pkg: String): Boolean = call(c, "blocked", pkg)?.getBoolean("v") ?: false
    fun hint(c: Context, pkg: String) { call(c, "hint", pkg) }
    fun record(c: Context, pkg: String, label: String) { call(c, "record", pkg, Bundle().apply { putString("label", label) }) }
    fun study(c: Context, pkg: String, op: String) { call(c, "study", pkg, Bundle().apply { putString("op", op) }) }
    fun scrolls(c: Context, json: String) { call(c, "scrolls", json) }
}
