package sse.focusflow.app.shield

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

enum class BlockMode { ALLOW_ONLY, BLOCK_SELECTED }

/** days: 1 = Monday ... 7 = Sunday. Minutes are since midnight. endMin < startMin means it runs past midnight. */
data class Schedule(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val days: Set<Int>,
    val startMin: Int,
    val endMin: Int,
    val enabled: Boolean = true
)

data class ShieldConfig(
    val enabled: Boolean = true,
    val mode: BlockMode = BlockMode.ALLOW_ONLY,
    val blocked: Set<String> = PRESETS.flatMap { it.second }.toSet(),
    val allowed: Set<String> = emptySet(),
    val blockShorts: Boolean = true,
    val shortsAlways: Boolean = true,
    val strict: Boolean = false,
    val schedules: List<Schedule> = emptyList()
)

/** Label to package names. Some apps ship under several package ids. */
val PRESETS = listOf(
    "YouTube" to listOf("com.google.android.youtube"),
    "Facebook" to listOf("com.facebook.katana", "com.facebook.lite"),
    "Instagram" to listOf("com.instagram.android"),
    "TikTok" to listOf("com.zhiliaoapp.musically", "com.ss.android.ugc.trill"),
    "X" to listOf("com.twitter.android"),
    "Snapchat" to listOf("com.snapchat.android"),
    "Reddit" to listOf("com.reddit.frontpage"),
    "Netflix" to listOf("com.netflix.mediaclient")
)

object ShieldStore {
    val config = MutableStateFlow(ShieldConfig())
    private var prefs: SharedPreferences? = null

    fun init(c: Context) {
        val p = c.getSharedPreferences("shield", Context.MODE_PRIVATE).also { prefs = it }
        val d = ShieldConfig()
        config.value = ShieldConfig(
            enabled = p.getBoolean("enabled", d.enabled),
            mode = runCatching { BlockMode.valueOf(p.getString("mode", null) ?: "") }.getOrDefault(d.mode),
            blocked = p.getStringSet("blocked", null) ?: d.blocked,
            allowed = p.getStringSet("allowed", null) ?: d.allowed,
            blockShorts = p.getBoolean("shorts", d.blockShorts),
            shortsAlways = p.getBoolean("shortsAlways", d.shortsAlways),
            strict = p.getBoolean("strict", d.strict),
            schedules = fromJson(p.getString("schedules", null))
        )
    }

    fun update(f: (ShieldConfig) -> ShieldConfig) {
        val c = f(config.value)
        config.value = c
        prefs?.edit()
            ?.putBoolean("enabled", c.enabled)?.putString("mode", c.mode.name)
            ?.putStringSet("blocked", c.blocked)?.putStringSet("allowed", c.allowed)
            ?.putBoolean("shorts", c.blockShorts)?.putBoolean("shortsAlways", c.shortsAlways)
            ?.putBoolean("strict", c.strict)?.putString("schedules", toJson(c.schedules))?.apply()
    }

    private fun toJson(l: List<Schedule>) = JSONArray().also { a ->
        l.forEach { s ->
            a.put(JSONObject().put("id", s.id).put("name", s.name).put("days", JSONArray(s.days.toList()))
                .put("start", s.startMin).put("end", s.endMin).put("on", s.enabled))
        }
    }.toString()

    private fun fromJson(s: String?): List<Schedule> = runCatching {
        val a = JSONArray(s)
        (0 until a.length()).map { i ->
            val o = a.getJSONObject(i)
            val d = o.getJSONArray("days")
            Schedule(o.getString("id"), o.getString("name"), (0 until d.length()).map { d.getInt(it) }.toSet(),
                o.getInt("start"), o.getInt("end"), o.getBoolean("on"))
        }
    }.getOrDefault(emptyList())
}
