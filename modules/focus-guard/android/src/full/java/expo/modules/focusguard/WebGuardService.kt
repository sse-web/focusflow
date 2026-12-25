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
 * Full edition only. It does two things:
 *  1. Notices the moment any app's window opens (only the app's name is used) and tells the Shield service, so a blocked app
 *     is covered at once instead of after the next check.
 *  2. In supported browsers, reads the address bar and covers just the web page with the block screen when the site is on
 *     the block list, or is 18+ content. The browser's own buttons stay usable, so the user can close the tab or switch tabs.
 *  3. When the user turns these on: counts and limits short video feeds, and reads the title and channel of the video on
 *     screen to tell study videos from entertainment.
 * Screen text it reads is never stored or sent anywhere.
 */
class WebGuardService : AccessibilityService() {
    private val handler = Handler(Looper.getMainLooper())
    private var overlay: BlockOverlay? = null
    private var pending = false
    private var shortsOverlay: BlockOverlay? = null
    private var raw: String? = null
    private var cached: Config? = null
    private var shortsPending = false
    private var studyRunning = false
    private var swipePkg = ""  // set while a swipe of a short video feed is settling
    private var swipeIndex = -1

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
        if (!floatingRunning && GuardService.instance != null) { floatingRunning = true; handler.post(floatingRun) }
        val stateChange = event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
        if (stateChange) GuardService.instance?.hint(pkg)
        if (pkg in BROWSERS || (stateChange && overlay?.visible == true)) schedule()
        try { watchMedia(event, pkg, stateChange) } catch (_: Throwable) { /* never crash the accessibility service */ }
    }

    // ---------- floating, picture-in-picture and split windows ----------
    private var floatingRunning = false
    private var cover: TextView? = null
    private val floatingRun = object : Runnable {
        override fun run() {
            try { coverFloating() } catch (_: Throwable) {}
            if (GuardService.instance != null) handler.postDelayed(this, 300) else { removeCover(); floatingRunning = false }
        }
    }

    private fun coverFloating() {
        val guard = GuardService.instance ?: return
        val m = resources.displayMetrics
        for (win in windows) {
            if (win.type != AccessibilityWindowInfo.TYPE_APPLICATION) continue
            val pkg = win.root?.packageName?.toString() ?: continue
            val r = Rect(); win.getBoundsInScreen(r)
            val pip = Build.VERSION.SDK_INT >= 26 && win.isInPictureInPictureMode
            val small = r.width().toLong() * r.height() < m.widthPixels.toLong() * m.heightPixels * 8 / 10
            // The app in front already has the full block screen.
            if (!pip && (!small || guard.blockingPkg == pkg)) continue
            if (!guard.isBlocked(pkg)) continue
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
        v.text = "Blocked by FocusFlow"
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
        if (GuardService.instance?.blockingPkg.isNullOrEmpty()) MediaHush.release(this)
    }

    private fun config(): Config {
        val r = Guard.rawConfig(this)
        return cached?.takeIf { r == raw } ?: Guard.parse(r).also { raw = r; cached = it }
    }

    // ---------- short videos and study videos ----------
    /** Screen content is only read for a feature the user switched on, in the apps that feature covers. */
    private fun watchMedia(event: AccessibilityEvent, pkg: String, stateChange: Boolean) {
        val cfg = config()
        val shorts = cfg.enabled && cfg.scrollLimit.enabled && pkg in cfg.scrollLimit.apps
        if (shorts && event.eventType == AccessibilityEvent.TYPE_VIEW_SCROLLED) noteSwipe(event, pkg)
        if (shorts || (stateChange && shortsOverlay?.visible == true)) scheduleShorts(150)
        if (!studyRunning && studyWanted(cfg, pkg)) { studyRunning = true; handler.post(studyRun) }
    }

    private fun studyWanted(c: Config, pkg: String) =
        c.enabled && (pkg == ShortsDetector.YOUTUBE || pkg in BROWSERS) && c.timerFor(pkg)?.exemptStudy == true

    private fun appRoot(match: (String) -> Boolean): AccessibilityNodeInfo? =
        windows.mapNotNull { it.root }.firstOrNull { match(it.packageName?.toString() ?: "") }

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
        if (root == null || pkg == null || GuardService.instance?.blockingPkg == pkg || !ShortsDetector.isInShorts(root, pkg)) {
            if (shortsOverlay?.visible == true && GuardService.instance?.blockingPkg.isNullOrEmpty()) MediaHush.release(this)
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
            Guard.recordBlock(this, pkg, name)
        }
        scheduleShorts(400) // keep checking, so the screen goes as soon as the feed is left
    }

    private fun leaveShorts() {
        performGlobalAction(GLOBAL_ACTION_BACK)
        // Some apps ignore Back on their first screen. If the feed is still there, go home instead.
        handler.postDelayed({ if (shortsOverlay?.visible == true) performGlobalAction(GLOBAL_ACTION_HOME) }, 1500)
    }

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
        if (GuardService.instance?.blockingPkg == pkg) return
        val screen = Rect(); root.getBoundsInScreen(screen)
        var playerBottom = -1
        var headerHeight = dp(220)
        val landscape = screen.width() > screen.height()
        var playerSeen = false

        if (pkg == ShortsDetector.YOUTUBE) {
            if (ShortsDetector.isInShorts(root, pkg)) { StudyState.set(pkg, false); return }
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
            if (hostOf(text) != "youtube.com" || (text.contains("/") && !(text.contains("/watch") || text.contains("/live")))) { StudyState.set(pkg, false); return }
            val web = regionFor(root, url)
            playerBottom = web.top + web.width() * 9 / 16
            headerHeight = dp(250)
            playerSeen = true
        }
        // Full screen (landscape) hides the title, so the verdict from before going full screen stays.
        if (landscape && playerSeen) { StudyState.hold(pkg); return }
        if (playerBottom < 0) return // no player: the grace time runs out and the timer resumes

        val header = ArrayList<String>()
        walkNodes(root, if (pkg in BROWSERS) 30 else 14, if (pkg in BROWSERS) 900 else 350) { n, r ->
            if (r.top >= playerBottom - dp(4) && r.top < playerBottom + headerHeight) {
                n.text?.toString()?.let { header.add(it) }
                n.contentDescription?.toString()?.let { header.add(it) }
            }
        }
        // The title block is the one with the subscribe button. Without it, the page is scrolled or covered by comments.
        if (header.none { h -> SUBSCRIBE.any { h.contains(it, ignoreCase = true) } }) { StudyState.hold(pkg); return }
        StudyState.set(pkg, StudyClassifier.classify(header, cfg.studyKeywords, cfg.studyChannels).isStudy)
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
        ov.showWeb(region, host, heading, message, { performGlobalAction(GLOBAL_ACTION_BACK) })
        // 18+ attempts are deliberately not written to the insights log.
        if (!was) { if (!adult) Guard.recordBlock(this, host, host); handler.postDelayed(recheck, 600) }
    }

    private fun hide() { overlay?.hide(); handler.removeCallbacks(recheck) }

    private fun stopMedia() {
        handler.removeCallbacks(studyRun); handler.removeCallbacks(shortsRun); handler.removeCallbacks(swipeSettled)
        studyRunning = false; shortsPending = false; swipePkg = ""
        shortsOverlay?.hide(); StudyState.clear(); ScrollCounter.leave()
    }

    override fun onInterrupt() { hide() }
    override fun onDestroy() { hide(); stopMedia(); removeCover(); MediaHush.release(this); handler.removeCallbacksAndMessages(null); super.onDestroy() }

    companion object {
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
