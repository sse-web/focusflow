package expo.modules.focusguard

import android.accessibilityservice.AccessibilityService
import android.graphics.Rect
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.util.Calendar

/**
 * Full edition only. It does two things:
 *  1. Notices the moment any app's window opens (only the app's name is used) and tells the Shield service, so a blocked app
 *     is covered at once instead of after the next check.
 *  2. In supported browsers, reads the address bar and covers just the web page with the block screen when the site is on
 *     the block list, or is 18+ content. The browser's own buttons stay usable, so the user can close the tab or switch tabs.
 * What it reads is never stored or sent anywhere.
 */
class WebGuardService : AccessibilityService() {
    private val handler = Handler(Looper.getMainLooper())
    private var overlay: BlockOverlay? = null
    private var pending = false

    private val evaluateRun = Runnable { pending = false; safeEvaluate() }
    private val recheck = object : Runnable {
        override fun run() {
            if (overlay?.visible != true) return
            safeEvaluate()
            if (overlay?.visible == true) handler.postDelayed(this, 600)
        }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString() ?: return
        if (pkg == packageName) return
        val stateChange = event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
        if (stateChange) GuardService.instance?.hint(pkg)
        if (pkg in BROWSERS || (stateChange && overlay?.visible == true)) schedule()
    }

    private fun schedule() { if (!pending) { pending = true; handler.postDelayed(evaluateRun, 120) } }
    private fun safeEvaluate() { try { evaluate() } catch (_: Throwable) { /* never crash the accessibility service */ } }

    private fun isActive(c: Config, now: Long) =
        c.enabled && c.sites.isNotEmpty() && (Guard.focusActive(c, now) || Guard.activeSchedule(c, Calendar.getInstance()) != null)

    private fun evaluate() {
        val now = System.currentTimeMillis()
        val cfg = Guard.parse(Guard.rawConfig(this))
        val adultOn = cfg.enabled && cfg.adult
        val sitesOn = isActive(cfg, now)
        if (!adultOn && !sitesOn) { hide(); return }

        val root = windows.mapNotNull { it.root }.firstOrNull { it.packageName?.toString() in BROWSERS } ?: run { hide(); return }
        val pkg = root.packageName.toString()
        val url = findUrlNode(root, pkg) ?: run { hide(); return } // no address bar (tab switcher, full screen video): leave the browser alone
        if (url.isFocused) return                                  // the user is typing an address: wait until they press Go
        val text = url.text?.toString() ?: return
        val host = hostOf(text) ?: run { hide(); return }

        val adult = adultOn && Adult.matches(host, text.lowercase())
        val site = sitesOn && cfg.sites.any { host == it || host.endsWith(".$it") }
        if (!adult && !site) { hide(); return }
        show(host, adult, cfg, now, regionFor(root, url))
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    /** The part of the screen showing the web page. */
    private fun regionFor(root: AccessibilityNodeInfo, url: AccessibilityNodeInfo): Rect {
        val sw = resources.displayMetrics.widthPixels
        val sh = resources.displayMetrics.heightPixels
        findWebView(root)?.let { n ->
            val r = Rect(); n.getBoundsInScreen(r)
            if (r.width() > sw / 2 && r.height() > sh / 5) return r
        }
        // The page was not found in the tree: use the space next to the address bar.
        val u = Rect(); url.getBoundsInScreen(u)
        return if (u.top < sh / 2) Rect(0, u.bottom, sw, maxOf(sh - dp(88), u.bottom + dp(240))) else Rect(0, dp(96), sw, u.top)
    }

    private fun findWebView(root: AccessibilityNodeInfo): AccessibilityNodeInfo? {
        var visited = 0
        fun walk(n: AccessibilityNodeInfo?, depth: Int): AccessibilityNodeInfo? {
            if (n == null || depth > 14 || visited++ > 400) return null
            if (n.className?.toString() == "android.webkit.WebView" && n.isVisibleToUser) return n
            for (i in 0 until n.childCount) walk(n.getChild(i), depth + 1)?.let { return it }
            return null
        }
        return walk(root, 0)
    }

    private fun findUrlNode(root: AccessibilityNodeInfo, pkg: String): AccessibilityNodeInfo? {
        for (name in URL_IDS) {
            val n = root.findAccessibilityNodeInfosByViewId("$pkg:id/$name").firstOrNull()
            if (n != null && !n.text.isNullOrBlank()) return n
        }
        // Other browsers: the first node whose id mentions "url" and that has text. The search is capped.
        var visited = 0
        fun walk(n: AccessibilityNodeInfo?, depth: Int): AccessibilityNodeInfo? {
            if (n == null || depth > 12 || visited++ > 300) return null
            val id = n.viewIdResourceName
            if (id != null && id.contains("url", ignoreCase = true) && !n.text.isNullOrBlank()) return n
            for (i in 0 until n.childCount) walk(n.getChild(i), depth + 1)?.let { return it }
            return null
        }
        return walk(root, 0)
    }

    /** "https://www.youtube.com/watch?v=x" or "youtube.com/watch" becomes "youtube.com". Search text (with spaces) gives null. */
    private fun hostOf(raw: String): String? {
        var s = raw.trim().lowercase()
        if (s.isEmpty() || s.contains(' ')) return null
        s = s.removePrefix("https://").removePrefix("http://")
        s = s.substringBefore('/').substringBefore('?').substringBefore('#').substringBefore(':')
        s = s.removePrefix("www.").removePrefix("m.")
        return if (s.contains('.')) s else null
    }

    private fun show(host: String, adult: Boolean, cfg: Config, now: Long, region: Rect) {
        val ov = overlay ?: BlockOverlay(this, true).also { overlay = it }
        val was = ov.visible
        val focus = Guard.focusActive(cfg, now)
        val sc = if (focus) null else Guard.activeSchedule(cfg, Calendar.getInstance())
        val heading = when {
            adult -> "18+ CONTENT BLOCKED"
            focus -> "FOCUS MODE ON"
            sc?.bedtime == true -> "BEDTIME MODE"
            sc != null && sc.name.isNotBlank() -> sc.name.uppercase() + " ON"
            else -> "SCHEDULE ON"
        }
        val message = when {
            adult -> "This website is blocked. Take a break and do something good for yourself."
            sc?.bedtime == true -> "Time to wind down. Sleep well and come back fresh."
            else -> "Stay with it. Your future self will thank you."
        }
        ov.setSub(if (adult || !isActive(cfg, now)) "" else Guard.subText(cfg, now))
        ov.showWeb(region, host, heading, message) { performGlobalAction(GLOBAL_ACTION_BACK) }
        // 18+ attempts are deliberately not written to the insights log.
        if (!was) { if (!adult) Guard.recordBlock(this, host, host); handler.postDelayed(recheck, 600) }
    }

    private fun hide() { overlay?.hide(); handler.removeCallbacks(recheck) }

    override fun onInterrupt() { hide() }
    override fun onDestroy() { hide(); handler.removeCallbacks(evaluateRun); super.onDestroy() }

    companion object {
        val BROWSERS = setOf(
            "com.android.chrome", "com.chrome.beta", "com.chrome.dev", "com.chrome.canary", "org.mozilla.firefox", "org.mozilla.firefox_beta",
            "org.mozilla.fenix", "com.microsoft.emmx", "com.brave.browser", "com.opera.browser", "com.opera.mini.native",
            "com.sec.android.app.sbrowser", "com.duckduckgo.mobile.android", "com.vivaldi.browser", "com.kiwibrowser.browser"
        )
        private val URL_IDS = listOf("url_bar", "url_field", "mozac_browser_toolbar_url_view", "location_bar_edit_text", "omnibarTextInput", "search_box_text")
    }
}
