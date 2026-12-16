package expo.modules.focusguard

import android.accessibilityservice.AccessibilityService
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.util.Calendar

/**
 * Full edition only. While Shield is active it reads the address bar of a supported browser and, when the site is on the
 * block list, covers the page with the block screen. It only receives events from the browsers listed in ff_web_guard.xml,
 * and it never stores or sends what it reads.
 */
class WebGuardService : AccessibilityService() {
    private val handler = Handler(Looper.getMainLooper())
    private var overlay: BlockOverlay? = null
    private var lastRun = 0L

    private val recheck = object : Runnable {
        override fun run() {
            if (overlay?.visible != true) return
            val cfg = Guard.parse(Guard.rawConfig(this@WebGuardService))
            val pkg = try { rootInActiveWindow?.packageName?.toString() } catch (_: Exception) { null }
            if (!isActive(cfg, System.currentTimeMillis()) || (pkg != null && pkg !in BROWSERS && !pkg.contains("inputmethod"))) hide()
            else { overlay?.setProgress(Guard.progress(cfg, System.currentTimeMillis())); overlay?.setSub(Guard.subText(cfg, System.currentTimeMillis())); handler.postDelayed(this, 1000) }
        }
    }

    private fun isActive(c: Config, now: Long) = c.enabled && c.sites.isNotEmpty() && (Guard.focusActive(c, now) || Guard.activeSchedule(c, Calendar.getInstance()) != null)

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString() ?: return
        if (pkg !in BROWSERS) return
        val now = System.currentTimeMillis()
        if (now - lastRun < 250) return
        lastRun = now
        try {
            val cfg = Guard.parse(Guard.rawConfig(this))
            if (!isActive(cfg, now)) { hide(); return }
            val host = readUrl(browserRoot(pkg), pkg)?.let { hostOf(it) } ?: return
            if (cfg.sites.any { host == it || host.endsWith(".$it") }) show(host, cfg, now) else hide()
        } catch (_: Throwable) { /* never crash the accessibility service */ }
    }

    /** The browser's own window, even while the keyboard is the active window. */
    private fun browserRoot(pkg: String): AccessibilityNodeInfo? =
        windows.mapNotNull { it.root }.firstOrNull { it.packageName?.toString() == pkg } ?: rootInActiveWindow

    private fun readUrl(root: AccessibilityNodeInfo?, pkg: String): String? {
        if (root == null) return null
        for (name in URL_IDS) {
            val t = root.findAccessibilityNodeInfosByViewId("$pkg:id/$name").firstOrNull()?.text?.toString()
            if (!t.isNullOrBlank()) return t
        }
        // Other browsers: the first node whose id mentions "url" and that has text. The search is capped.
        var visited = 0
        fun walk(n: AccessibilityNodeInfo?, depth: Int): String? {
            if (n == null || depth > 12 || visited++ > 300) return null
            val id = n.viewIdResourceName
            if (id != null && id.contains("url", ignoreCase = true) && !n.text.isNullOrBlank()) return n.text.toString()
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

    private fun show(host: String, cfg: Config, now: Long) {
        val ov = overlay ?: BlockOverlay(this, true).also { overlay = it }
        val was = ov.visible
        val focus = Guard.focusActive(cfg, now)
        val sc = if (focus) null else Guard.activeSchedule(cfg, Calendar.getInstance())
        val heading = when {
            focus -> "FOCUS MODE ON"
            sc?.bedtime == true -> "BEDTIME MODE"
            sc != null && sc.name.isNotBlank() -> sc.name.uppercase() + " ON"
            else -> "SCHEDULE ON"
        }
        val message = if (sc?.bedtime == true) "Time to wind down. Sleep well and come back fresh." else "Stay with it. Your future self will thank you."
        ov.setProgress(Guard.progress(cfg, now))
        ov.setSub(Guard.subText(cfg, now))
        ov.show(host, "", heading, message, false)
        if (!was) { Guard.recordBlock(this, host, host); handler.postDelayed(recheck, 1000) }
    }

    private fun hide() { overlay?.hide(); handler.removeCallbacks(recheck) }

    override fun onInterrupt() { hide() }
    override fun onDestroy() { hide(); super.onDestroy() }

    companion object {
        /** Keep in step with android:packageNames in res/xml/ff_web_guard.xml. */
        val BROWSERS = setOf(
            "com.android.chrome", "com.chrome.beta", "com.chrome.dev", "com.chrome.canary", "org.mozilla.firefox", "org.mozilla.firefox_beta",
            "org.mozilla.fenix", "com.microsoft.emmx", "com.brave.browser", "com.opera.browser", "com.opera.mini.native",
            "com.sec.android.app.sbrowser", "com.duckduckgo.mobile.android", "com.vivaldi.browser", "com.kiwibrowser.browser"
        )
        private val URL_IDS = listOf("url_bar", "url_field", "mozac_browser_toolbar_url_view", "location_bar_edit_text", "omnibarTextInput", "search_box_text")
    }
}
