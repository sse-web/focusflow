package sse.focusflow.app.shield

import android.accessibilityservice.AccessibilityService
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.widget.Toast
import sse.focusflow.app.data.BlockStats
import sse.focusflow.app.focus.FocusEngine
import kotlinx.coroutines.*

class ShieldService : AccessibilityService() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private lateinit var overlay: BlockOverlay
    private var ignored = emptySet<String>()
    private var allowed = emptySet<String>()
    private var strictSet = emptySet<String>()
    private var lastPkg = ""
    private var lastBack = 0L
    private var lastShortsCheck = 0L
    private var labelPkg = ""
    private var labelText = ""

    override fun onServiceConnected() {
        overlay = BlockOverlay(this, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY) { performGlobalAction(GLOBAL_ACTION_HOME) }
        refreshSets()
        scope.launch { FocusEngine.state.collect { reevaluate() } }
        scope.launch { ShieldStore.config.collect { refreshSets(); reevaluate() } }
        scope.launch { while (isActive) { delay(15_000); reevaluate() } } // schedules start/end while an app is open
    }

    private fun refreshSets() {
        ignored = ShieldEngine.ignored(this); allowed = ShieldEngine.alwaysAllowed(this); strictSet = ShieldEngine.strictBlocked(this)
    }

    private fun label(pkg: String): String {
        if (pkg != labelPkg) {
            labelPkg = pkg
            labelText = runCatching { packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString() }.getOrDefault(pkg)
        }
        return labelText
    }

    private fun subText(): String {
        val s = FocusEngine.state.value
        if (ShieldEngine.focusActive(s)) return "%02d:%02d left".format(s.leftSec / 60, s.leftSec % 60)
        val sc = ShieldEngine.activeSchedule() ?: return ""
        return "until %02d:%02d".format(sc.endMin / 60, sc.endMin % 60)
    }

    private fun reevaluate() {
        if (!::overlay.isInitialized) return
        val pkg = lastPkg
        if (pkg.isNotEmpty() && ShieldEngine.shouldBlock(pkg, ignored, allowed, strictSet)) {
            val was = overlay.visible
            overlay.setSub(subText())
            overlay.show(label(pkg))
            if (!was) BlockStats.record()
        } else overlay.hide()
    }

    override fun onAccessibilityEvent(e: AccessibilityEvent?) {
        val pkg = e?.packageName?.toString() ?: return
        if (e.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED && pkg !in ignored) {
            lastPkg = pkg
            reevaluate()
        }
        if (pkg == lastPkg) checkShorts(pkg)
    }

    /** Best effort: if a short-video player is on screen, press Back. */
    private fun checkShorts(pkg: String) {
        val ids = ShieldEngine.SHORTS_RULES[pkg] ?: return
        val cfg = ShieldStore.config.value
        if (!cfg.enabled || !cfg.blockShorts || !(cfg.shortsAlways || ShieldEngine.focusActive())) return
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
