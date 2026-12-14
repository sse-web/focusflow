package com.focusflow.app.shield

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.widget.Toast
import com.focusflow.app.focus.FocusEngine
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.collect

class ShieldService : AccessibilityService() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private lateinit var overlay: BlockOverlay
    private var ignored = emptySet<String>()
    private var allowed = emptySet<String>()
    private var lastPkg = ""
    private var lastBack = 0L
    private var lastShortsCheck = 0L

    override fun onServiceConnected() {
        overlay = BlockOverlay(this)
        refreshSets()
        scope.launch {
            var wasActive = false
            FocusEngine.state.collect { s ->
                val active = ShieldEngine.focusActive(s)
                if (!active) overlay.hide() else overlay.setTime(s.leftSec)
                if (active && !wasActive) evaluate(lastPkg) // session just started while another app is open
                wasActive = active
            }
        }
        scope.launch { ShieldStore.config.collect { refreshSets(); evaluate(lastPkg) } }
    }

    private fun refreshSets() { ignored = ShieldEngine.ignored(this); allowed = ShieldEngine.alwaysAllowed(this) }

    private fun label(pkg: String) = runCatching {
        packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
    }.getOrDefault(pkg)

    private fun evaluate(pkg: String) {
        if (pkg.isEmpty() || !::overlay.isInitialized) return
        if (ShieldEngine.shouldBlock(pkg, ignored, allowed)) overlay.show(label(pkg)) else overlay.hide()
    }

    override fun onAccessibilityEvent(e: AccessibilityEvent?) {
        val pkg = e?.packageName?.toString() ?: return
        if (e.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED && pkg !in ignored) {
            lastPkg = pkg
            evaluate(pkg)
        }
        if (pkg == lastPkg) checkShorts(pkg)
    }

    /** Best effort: if a short-video player is on screen, press Back. */
    private fun checkShorts(pkg: String) {
        val ids = ShieldEngine.SHORTS_RULES[pkg] ?: return
        val cfg = ShieldStore.config.value
        if (!cfg.blockShorts || !(cfg.shortsAlways || ShieldEngine.focusActive())) return
        val now = System.currentTimeMillis()
        if (now - lastShortsCheck < 300 || now - lastBack < 1200) return
        lastShortsCheck = now
        val root = rootInActiveWindow ?: return
        val found = try { ids.any { root.findAccessibilityNodeInfosByViewId("$pkg:id/$it").isNotEmpty() } } catch (_: Exception) { false }
        if (found) {
            lastBack = now
            performGlobalAction(GLOBAL_ACTION_BACK)
            Toast.makeText(this, "Shorts are blocked by FocusFlow", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onInterrupt() {}

    override fun onDestroy() {
        scope.cancel()
        if (::overlay.isInitialized) overlay.hide()
        super.onDestroy()
    }
}
