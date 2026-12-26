package expo.modules.focusguard

import android.accessibilityservice.AccessibilityService
import android.graphics.Rect
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Reel Scroller plugin: counts short videos and covers the feed once the daily limit is reached.
 * Only the daily numbers are saved. Screen text is never stored or sent anywhere.
 */
class ReelGuardService : AccessibilityService() {
    private val handler = Handler(Looper.getMainLooper())
    private var shortsOverlay: BlockOverlay? = null
    private var shortsPending = false
    private var swipePkg = ""  // set while a swipe of a short video feed is settling
    private var swipeIndex = -1

    private fun config(): Config = CoreClient.config(this).config
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun appRoot(match: (String) -> Boolean): AccessibilityNodeInfo? =
        windows.mapNotNull { it.root }.firstOrNull { match(it.packageName?.toString() ?: "") }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString() ?: return
        if (pkg == packageName) return
        try {
            val cfg = config()
            val shorts = cfg.enabled && cfg.scrollLimit.enabled && pkg in cfg.scrollLimit.apps
            if (shorts && event.eventType == AccessibilityEvent.TYPE_VIEW_SCROLLED) noteSwipe(event, pkg)
            if (shorts || (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED && shortsOverlay?.visible == true)) scheduleShorts(150)
        } catch (_: Throwable) { /* never crash the accessibility service */ }
    }

    /** Only the feed itself counts: comment sheets, carousels and progress bars are too small. */
    private fun noteSwipe(event: AccessibilityEvent, pkg: String) {
        val source = event.source ?: return
        val r = Rect(); source.getBoundsInScreen(r)
        val m = resources.displayMetrics
        if (r.height() < m.heightPixels * 0.55f || r.width() < m.widthPixels * 0.8f) return
        swipePkg = pkg; swipeIndex = event.fromIndex
        ScrollCounter.moving(this, pkg, event.fromIndex, System.currentTimeMillis())
        handler.removeCallbacks(swipeSettled); handler.postDelayed(swipeSettled, 400)
    }

    private val swipeSettled = Runnable {
        val pkg = swipePkg
        swipePkg = ""
        try {
            val root = appRoot { it == pkg }
            if (root != null && ShortsDetector.isInShorts(root, pkg) && !commentsOpen(root)) {
                ScrollCounter.swiped(this, pkg, signature(root), swipeIndex, System.currentTimeMillis())
                scheduleShorts(0)
            }
        } catch (_: Throwable) {}
    }

    private fun commentsOpen(root: AccessibilityNodeInfo): Boolean {
        var typing = false
        walkNodes(root, 16, 350) { n, _ -> if (n.className?.toString() == "android.widget.EditText") typing = true }
        return typing
    }

    /** A hash of the caption area (bottom left), only to tell one video from the next. 0 = nothing readable. */
    private fun signature(root: AccessibilityNodeInfo): Int {
        val screen = Rect(); root.getBoundsInScreen(screen)
        val parts = StringBuilder()
        walkNodes(root, 16, 350) { n, r ->
            val t = n.text?.toString() ?: return@walkNodes
            if (r.top > screen.top + screen.height() * 0.55f && r.left < screen.left + screen.width() * 0.5f && t.any { it.isLetter() }) parts.append(t)
        }
        return if (parts.isEmpty()) 0 else parts.toString().hashCode()
    }

    private val shortsRun = Runnable { shortsPending = false; try { checkShorts() } catch (_: Throwable) {} }
    private fun scheduleShorts(delay: Long) {
        if (delay == 0L) { handler.removeCallbacks(shortsRun); shortsPending = false }
        if (!shortsPending) { shortsPending = true; handler.postDelayed(shortsRun, delay) }
    }

    private fun checkShorts() {
        val cfg = config()
        val limit = cfg.scrollLimit
        val root = if (cfg.enabled && limit.enabled) appRoot { it in limit.apps } else null
        val pkg = root?.packageName?.toString()
        // If Shield is already covering this app (focus session or cooldown), that screen is enough.
        if (root == null || pkg == null || CoreClient.config(this).blocking == pkg || !ShortsDetector.isInShorts(root, pkg)) {
            if (shortsOverlay?.visible == true && CoreClient.config(this).blocking.isEmpty()) MediaHush.release(this)
            shortsOverlay?.hide(); ScrollCounter.leave(); return
        }
        if (swipePkg.isEmpty()) ScrollCounter.observe(pkg, signature(root))
        val total = ScrollCounter.total(this)
        if (total < limit.dailyLimit) { shortsOverlay?.hide(); return }

        val ov = shortsOverlay ?: BlockOverlay(this, true).also { shortsOverlay = it }
        val was = ov.visible
        val m = resources.displayMetrics
        // The app's bottom bar stays uncovered, so its other sections are still one tap away.
        val region = Rect(0, dp(36), m.widthPixels, m.heightPixels - dp(96))
        ov.showWeb(
            region, "", cfg.label("shortsHeading", "SHORT-FORM LIMIT REACHED"),
            cfg.label("shortsMsg", "That is enough short videos for today. Everything else still works."), { leaveShorts() },
            title = cfg.label("shortsTitle", "{n}/{limit} scrolls today").replace("{n}", total.toString()).replace("{limit}", limit.dailyLimit.toString()),
            backText = cfg.label("goBack", "Go back"), appText = cfg.label("openApp", "Back to FocusFlow")
        )
        if (ov.visible) MediaHush.hold(this, !was)
        if (!was && ov.visible) {
            val name = try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString() } catch (_: Exception) { pkg }
            CoreClient.record(this, pkg, name)
        }
        scheduleShorts(400) // keep checking, so the screen goes as soon as the feed is left
    }

    private fun leaveShorts() {
        performGlobalAction(GLOBAL_ACTION_BACK)
        // Some apps ignore Back on their first screen. If the feed is still there, go home instead.
        handler.postDelayed({ if (shortsOverlay?.visible == true) performGlobalAction(GLOBAL_ACTION_HOME) }, 1500)
    }

    private fun stop() {
        handler.removeCallbacksAndMessages(null)
        shortsPending = false; swipePkg = ""
        shortsOverlay?.hide(); ScrollCounter.leave(); MediaHush.release(this)
    }
    override fun onInterrupt() { stop() }
    override fun onDestroy() { stop(); super.onDestroy() }
}
