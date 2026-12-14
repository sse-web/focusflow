package com.focusflow.app.shield

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow

enum class BlockMode { ALLOW_ONLY, BLOCK_SELECTED }

data class ShieldConfig(
    val enabled: Boolean = true,
    val mode: BlockMode = BlockMode.ALLOW_ONLY,
    val blocked: Set<String> = PRESETS.flatMap { it.second }.toSet(),
    val allowed: Set<String> = emptySet(),
    val blockShorts: Boolean = true,
    val shortsAlways: Boolean = true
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
            shortsAlways = p.getBoolean("shortsAlways", d.shortsAlways)
        )
    }

    fun update(f: (ShieldConfig) -> ShieldConfig) {
        val c = f(config.value)
        config.value = c
        prefs?.edit()
            ?.putBoolean("enabled", c.enabled)?.putString("mode", c.mode.name)
            ?.putStringSet("blocked", c.blocked)?.putStringSet("allowed", c.allowed)
            ?.putBoolean("shorts", c.blockShorts)?.putBoolean("shortsAlways", c.shortsAlways)?.apply()
    }
}
