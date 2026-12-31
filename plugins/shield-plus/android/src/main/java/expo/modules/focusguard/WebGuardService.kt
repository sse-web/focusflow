package expo.modules.focusguard

import android.accessibilityservice.AccessibilityService
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Rect
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.Gravity
import android.view.WindowManager
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import android.widget.TextView
import java.util.Calendar

/**
 * Shield+ plugin: website and 18+ blocking, the study-video exemption, floating-window cover, and instant app-open hints to Core.
 * Rules come from Core over the signature-protected bridge. Screen text is never stored or sent anywhere.
 */
class WebGuardService : AccessibilityService() {
    private val handler = Handler(Looper.getMainLooper())
    private var overlay: BlockOverlay? = null
    private var pending = false
    private var studyRunning = false
    private var lastUninstallKick = 0L

    private val evaluateRun = Runnable { pending = false; safeEvaluate() }
    private val recheck = object : Runnable {
        override fun run() {
            if (overlay?.visible != true) return
            safeEvaluate()
            if (overlay?.visible == true) handler.postDelayed(this, 600)
        }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val windowChange = event.eventType == AccessibilityEvent.TYPE_WINDOWS_CHANGED || event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
        if (windowChange && CoreClient.config(this).guard) scheduleFloating()
        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName) return
        val stateChange = event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
        if (stateChange) CoreClient.hint(this, pkg)
        try { if (checkUninstallGuard(event, pkg)) return } catch (_: Throwable) {}
        if (pkg in BROWSERS || (stateChange && overlay?.visible == true)) schedule()
        try { watchMedia(pkg) } catch (_: Throwable) { /* never crash the accessibility service */ }
    }

    // ---------- floating, picture-in-picture and split windows ----------
    private var floatingRunning = false
    private var cover: TextView? = null
    private fun scheduleFloating() {
        if (floatingRunning) return
        floatingRunning = true
        handler.post(floatingRun)
    }
    private val floatingRun = object : Runnable {
        override fun run() {
            try { coverFloating() } catch (_: Throwable) {}
            // Only keep polling while a floating cover is actively shown (to track drags or dismissal).
            if (cover != null && CoreClient.config(this@WebGuardService).guard) handler.postDelayed(this, 300)
            else { removeCover(); floatingRunning = false }
        }
    }

    private fun coverFloating() {
        val m = resources.displayMetrics
        for (win in windows) {
            if (win.type != AccessibilityWindowInfo.TYPE_APPLICATION) continue
            val pkg = win.root?.packageName?.toString() ?: continue
            val r = Rect(); win.getBoundsInScreen(r)
            val pip = Build.VERSION.SDK_INT >= 26 && win.isInPictureInPictureMode
            val small = r.width().toLong() * r.height() < m.widthPixels.toLong() * m.heightPixels * 8 / 10
            // The app in front already has the full block screen.
            if (!pip && (!small || CoreClient.config(this).blocking == pkg)) continue
            if (!CoreClient.isBlocked(this, pkg)) continue
            MediaHush.hold(this, cover == null)
            showCover(r)
            return
        }
        removeCover()
    }

    private fun showCover(r: Rect) {
        val lp = WindowManager.LayoutParams(
            r.width(), r.height(), WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.OPAQUE
        )
        lp.gravity = Gravity.TOP or Gravity.LEFT
        lp.x = r.left; lp.y = r.top
        val wm = getSystemService(WINDOW_SERVICE) as WindowManager
        val old = cover
        if (old != null) { wm.updateViewLayout(old, lp); return }
        val v = TextView(this)
        v.text = CoreClient.config(this).config.label("blockedBy", "Blocked by FocusFlow")
        v.gravity = Gravity.CENTER
        v.setTextColor(Color.WHITE)
        v.setBackgroundColor(Color.rgb(30, 27, 75))
        v.isClickable = true // swallows taps, so the video can't be played again
        wm.addView(v, lp)
        cover = v
    }

    private fun removeCover() {
        val v = cover ?: return
        cover = null
        (getSystemService(WINDOW_SERVICE) as WindowManager).removeView(v)
        if (CoreClient.config(this).blocking.isEmpty()) MediaHush.release(this)
    }

    private fun config(): Config = CoreClient.config(this).config

    // ---------- study videos ----------
    /** Screen content is only read while the user has the study exemption on for this app. */
    private fun watchMedia(pkg: String) {
        if (!studyRunning && studyWanted(config(), pkg)) { studyRunning = true; handler.post(studyRun) }
    }

    private fun studyWanted(c: Config, pkg: String) =
        c.enabled && (pkg == ShortsDetector.YOUTUBE || pkg in BROWSERS) && c.timerFor(pkg)?.exemptStudy == true

    private fun appRoot(match: (String) -> Boolean): AccessibilityNodeInfo? =
        windows.mapNotNull { it.root }.firstOrNull { match(it.packageName?.toString() ?: "") }

    /** Re-reads the video title once a second while YouTube (or a browser) with a study exemption is on screen. */
    private val studyRun = object : Runnable {
        override fun run() {
            val again = try {
                val cfg = config()
                val root = appRoot { studyWanted(cfg, it) }
                if (root != null) readStudy(root, root.packageName.toString(), cfg)
                root != null
            } catch (_: Throwable) { false }
            if (again) handler.postDelayed(this, 1000) else studyRunning = false
        }
    }

    /**
     * Reads the title and channel shown just under the video player. The text is matched in memory and then dropped:
     * it is never logged, stored or sent. Suggested videos further down the page are left out.
     */
    private fun readStudy(root: AccessibilityNodeInfo, pkg: String, cfg: Config) {
        if (CoreClient.config(this).blocking == pkg) return
        val screen = Rect(); root.getBoundsInScreen(screen)
        var playerBottom = -1
        var headerHeight = dp(220)
        val landscape = screen.width() > screen.height()
        var playerSeen = false

        if (pkg == ShortsDetector.YOUTUBE) {
            if (ShortsDetector.isInShorts(root, pkg)) { CoreClient.study(this, pkg, CoreClient.STUDY_NO); return }
            for (id in PLAYER_IDS) for (n in root.findAccessibilityNodeInfosByViewId("$pkg:id/$id")) {
                if (!n.isVisibleToUser) continue
                val r = Rect(); n.getBoundsInScreen(r)
                playerSeen = true
                // The full-width video area or its time bar, in the upper part of the screen (not the mini player, and not a page-sized container).
                if (r.height() <= screen.height() * 0.6f && r.width() >= screen.width() * 0.9f && r.top < screen.top + screen.height() * 0.4f) playerBottom = maxOf(playerBottom, r.bottom)
            }
        } else {
            val url = findUrlNode(root, pkg) ?: return
            if (url.isFocused) return
            val text = url.text?.toString()?.lowercase() ?: return
            if (hostOf(text) != "youtube.com" || (text.contains("/") && !(text.contains("/watch") || text.contains("/live")))) { CoreClient.study(this, pkg, CoreClient.STUDY_NO); return }
            val web = regionFor(root, url)
            playerBottom = web.top + web.width() * 9 / 16
            headerHeight = dp(250)
            playerSeen = true
        }
        // Full screen (landscape) hides the title, so the verdict from before going full screen stays.
        if (landscape && playerSeen) { CoreClient.study(this, pkg, CoreClient.STUDY_HOLD); return }
        if (playerBottom < 0) return // no player: the grace time runs out and the timer resumes

        // An open chat or comment box (expanded live chat) sits where the title was: keep the verdict, don't judge chat messages.
        var typing = false
        walkNodes(root, 16, 350) { n, r -> if (r.top >= playerBottom && n.className?.toString() == "android.widget.EditText") typing = true }
        if (pkg == ShortsDetector.YOUTUBE && typing) { CoreClient.study(this, pkg, CoreClient.STUDY_HOLD); return }

        val header = ArrayList<String>()
        walkNodes(root, if (pkg in BROWSERS) 30 else 14, if (pkg in BROWSERS) 900 else 350) { n, r ->
            if (r.top >= playerBottom - dp(4) && r.top < playerBottom + headerHeight) {
                n.text?.toString()?.let { header.add(it) }
                n.contentDescription?.toString()?.let { header.add(it) }
            }
        }
        // The title block is the one with the subscribe button. Without it, the page is scrolled or covered by comments.
        if (header.none { h -> SUBSCRIBE.any { h.contains(it, ignoreCase = true) } }) { CoreClient.study(this, pkg, CoreClient.STUDY_HOLD); return }
        CoreClient.study(this, pkg, if (StudyClassifier.classify(header, cfg.studyKeywords, cfg.studyChannels).isStudy) CoreClient.STUDY_YES else CoreClient.STUDY_NO)
    }

    private fun schedule() { if (!pending) { pending = true; handler.postDelayed(evaluateRun, 120) } }
    private fun safeEvaluate() { try { evaluate() } catch (_: Throwable) { /* never crash the accessibility service */ } }

    private fun isActive(c: Config, now: Long) =
        c.enabled && (c.sites.isNotEmpty() || c.words.isNotEmpty()) && (Rules.focusActive(c, now) || Rules.activeSchedule(c, Calendar.getInstance()) != null)

    private fun evaluate() {
        val now = System.currentTimeMillis()
        val cfg = config()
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
        val query = text.lowercase().replace("+", " ").replace("%20", " ")
        val site = sitesOn && (cfg.sites.any { host == it || host.endsWith(".$it") } || cfg.words.any { query.contains(it) })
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
        val focus = Rules.focusActive(cfg, now)
        val sc = if (focus) null else Rules.activeSchedule(cfg, Calendar.getInstance())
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
        ov.setSub(if (adult || !isActive(cfg, now)) "" else Rules.subText(cfg, now))
        ov.showWeb(region, host, heading, message, { performGlobalAction(GLOBAL_ACTION_BACK) })
        // 18+ attempts are deliberately not written to the insights log.
        if (!was) { if (!adult) CoreClient.record(this, host, host); handler.postDelayed(recheck, 600) }
    }

    private fun hide() { overlay?.hide(); handler.removeCallbacks(recheck) }

    private fun stopMedia() {
        handler.removeCallbacks(studyRun)
        studyRunning = false
        CoreClient.study(this, "", CoreClient.STUDY_CLEAR)
    }

    override fun onInterrupt() { hide(); stopMedia(); removeCover(); MediaHush.release(this) }
    override fun onDestroy() { hide(); stopMedia(); removeCover(); MediaHush.release(this); handler.removeCallbacksAndMessages(null); super.onDestroy() }

    /**
     * Dismisses long-press launcher uninstall popups and uninstall confirmation dialogs immediately during strict sessions.
     * Catches OEM launchers (MIUI, One UI, ColorOS/Oplus, Vivo, Pixel) that render uninstall dialogs inside the launcher itself.
     */
    private fun checkUninstallGuard(event: AccessibilityEvent, pkg: String): Boolean {
        val now = System.currentTimeMillis()
        val cfg = config()
        if (now >= cfg.protectUntil) return false
        if (pkg in UNINSTALL_PKGS) {
            if (now - lastUninstallKick >= 350L) {
                lastUninstallKick = now
                performGlobalAction(GLOBAL_ACTION_BACK)
                performGlobalAction(GLOBAL_ACTION_HOME)
            }
            return true
        }
        val relevant = event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED ||
            event.eventType == AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED
        if (!relevant || now - lastUninstallKick < 400L) return false
        val root = event.source ?: rootInActiveWindow ?: return false
        var hasApp = false
        var hasUninstall = false
        var visited = 0
        fun scan(n: AccessibilityNodeInfo?, depth: Int) {
            if (n == null || depth > 8 || visited++ > 120 || (hasApp && hasUninstall)) return
            val t1 = n.text?.toString()?.lowercase()
            val t2 = n.contentDescription?.toString()?.lowercase()
            if ((t1 != null && t1.contains("focusflow")) || (t2 != null && t2.contains("focusflow"))) hasApp = true
            if ((t1 != null && UNINSTALL_WORDS.any { t1.contains(it) }) || (t2 != null && UNINSTALL_WORDS.any { t2.contains(it) })) hasUninstall = true
            for (i in 0 until n.childCount) scan(n.getChild(i), depth + 1)
        }
        scan(root, 0)
        if (hasApp && hasUninstall) {
            lastUninstallKick = now
            performGlobalAction(GLOBAL_ACTION_BACK)
            performGlobalAction(GLOBAL_ACTION_HOME)
            return true
        }
        return false
    }

    companion object {
        private val UNINSTALL_PKGS = setOf(
            "com.android.packageinstaller", "com.google.android.packageinstaller",
            "com.samsung.android.packageinstaller", "com.miui.packageinstaller",
            "com.coloros.packageinstaller", "com.oplus.packageinstaller", "com.oplus.appdetail",
            "com.vivo.packageinstaller", "com.huawei.packageinstaller", "com.hihonor.packageinstaller",
            "com.transsion.packageinstaller"
        )
        private val UNINSTALL_WORDS = listOf("uninstall", "remove app", "delete app", "अन्इंस्टॉल", "हटाएं")
        private val PLAYER_IDS = listOf("watch_player", "player_view", "player_fragment_container", "watch_while_time_bar_view")
        private val SUBSCRIBE = listOf("subscri", "सदस्य", "সাবস্ক্রাইব", "சப்ஸ்கிரைப்", "சந்தா")
        val BROWSERS = setOf(
            "com.android.chrome", "com.chrome.beta", "com.chrome.dev", "com.chrome.canary", "org.mozilla.firefox", "org.mozilla.firefox_beta",
            "org.mozilla.fenix", "com.microsoft.emmx", "com.brave.browser", "com.opera.browser", "com.opera.mini.native",
            "com.sec.android.app.sbrowser", "com.duckduckgo.mobile.android", "com.vivaldi.browser", "com.kiwibrowser.browser"
        )
        private val URL_IDS = listOf("url_bar", "url_field", "mozac_browser_toolbar_url_view", "location_bar_edit_text", "omnibarTextInput", "search_box_text")
    }
}
