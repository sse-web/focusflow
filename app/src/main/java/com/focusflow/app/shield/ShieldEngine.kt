package com.focusflow.app.shield

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.provider.Telephony
import android.view.inputmethod.InputMethodManager
import com.focusflow.app.focus.FocusEngine
import com.focusflow.app.focus.Mode
import com.focusflow.app.focus.TimerState
import java.time.LocalDateTime

object ShieldEngine {
    /** A focus session is active while it runs, and while it is paused part-way through. */
    fun focusActive(s: TimerState = FocusEngine.state.value) = s.mode == Mode.FOCUS && (s.running || s.leftSec < s.totalSec)

    /** Windows that must never change blocking state (system UI, keyboards, permission dialogs). */
    fun ignored(c: Context): Set<String> = buildSet {
        add("android"); add("com.android.systemui"); add("com.google.android.permissioncontroller"); add("com.android.permissioncontroller")
        runCatching { c.getSystemService(InputMethodManager::class.java).enabledInputMethodList.forEach { add(it.packageName) } }
    }

    /** Apps that stay usable during focus: this app, home screen, phone, SMS, maps, emergency. */
    fun alwaysAllowed(c: Context): Set<String> = buildSet {
        add(c.packageName)
        add("com.android.emergency"); add("com.android.incallui"); add("com.android.phone"); add("com.android.server.telecom")
        val pm = c.packageManager
        fun resolve(i: Intent) = pm.resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName
        resolve(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME))?.let(::add)
        resolve(Intent(Intent.ACTION_DIAL))?.let(::add)
        resolve(Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0")))?.let(::add)
        runCatching { Telephony.Sms.getDefaultSmsPackage(c) }.getOrNull()?.let(::add)
    }

    /** The schedule whose time window contains `now`, if any. */
    fun activeSchedule(cfg: ShieldConfig = ShieldStore.config.value, now: LocalDateTime = LocalDateTime.now()): Schedule? {
        val dow = now.dayOfWeek.value
        val prev = if (dow == 1) 7 else dow - 1
        val m = now.hour * 60 + now.minute
        return cfg.schedules.firstOrNull { s ->
            s.enabled && if (s.startMin <= s.endMin) dow in s.days && m >= s.startMin && m < s.endMin
            else (dow in s.days && m >= s.startMin) || (prev in s.days && m < s.endMin)
        }
    }

    /** In strict mode these stay blocked during focus so blocking can't be switched off from Settings. */
    fun strictBlocked(c: Context): Set<String> = buildSet {
        add("com.android.settings"); add("com.google.android.packageinstaller"); add("com.android.packageinstaller")
        runCatching { c.packageManager.resolveActivity(Intent(Settings.ACTION_SETTINGS), PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName }
            .getOrNull()?.let(::add)
    }

    fun shouldBlock(pkg: String, ignored: Set<String>, allowed: Set<String>, strictSet: Set<String> = emptySet(), cfg: ShieldConfig = ShieldStore.config.value): Boolean {
        if (!cfg.enabled || pkg in ignored) return false
        if (focusActive()) {
            if (cfg.strict && pkg in strictSet) return true
            if (pkg in allowed) return false
            return when (cfg.mode) {
                BlockMode.ALLOW_ONLY -> pkg !in cfg.allowed
                BlockMode.BLOCK_SELECTED -> pkg in cfg.blocked
            }
        }
        // Outside focus sessions, a running schedule blocks only the selected apps.
        if (activeSchedule(cfg) != null && pkg !in allowed) return pkg in cfg.blocked
        return false
    }

    /**
     * Screens that show short-video feeds, per app: resource ids of the full-screen player.
     * These ids come from the apps' own layouts and CAN CHANGE with app updates. Verify on a real device
     * (Android Studio > Layout Inspector) and extend this table to cover more apps.
     */
    val SHORTS_RULES = mapOf(
        "com.google.android.youtube" to listOf("reel_recycler", "reel_player_page_container", "reel_watch_fragment_root")
    )

    fun isEnabled(c: Context): Boolean {
        val s = Settings.Secure.getString(c.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
        val cn = ComponentName(c, ShieldService::class.java)
        return s.split(':').any { it.equals(cn.flattenToString(), true) || it.equals(cn.flattenToShortString(), true) }
    }
}
