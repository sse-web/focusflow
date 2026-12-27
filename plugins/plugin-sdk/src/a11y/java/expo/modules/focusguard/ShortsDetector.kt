package expo.modules.focusguard

import android.graphics.Rect
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Recognises only the full-screen, swipe-up short video feeds. Regular videos, home, search, messages and profiles are not matched.
 * These apps change their screens often, so this is best effort: when unsure, it answers "not a short".
 */
object ShortsDetector {
    const val YOUTUBE = "com.google.android.youtube"
    private const val INSTAGRAM = "com.instagram.android"
    private val FACEBOOK = setOf("com.facebook.katana", "com.facebook.lite")
    private val TIKTOK = setOf("com.zhiliaoapp.musically", "com.ss.android.ugc.trill")

    /** Button descriptions in English, Hindi, Bengali and Tamil. */
    private val RAIL = mapOf(
        "like" to listOf("like", "पसंद", "लाइक", "লাইক", "விருப்ப"),
        "comment" to listOf("comment", "टिप्पणी", "कमेंट", "মন্তব্য", "কমেন্ট", "கருத்து"),
        "share" to listOf("share", "शेयर", "साझा", "শেয়ার", "பகிர்")
    )
    private val YT_REGULAR = listOf("watch_while_time_bar_view", "player_fragment_container")
    private val YT_SHORTS = listOf("reel_recycler", "reel_watch_fragment", "reel_player_page_container", "shorts_player")
    private val IG_REELS = listOf("clips_viewer_view_pager", "clips_video_container", "root_clips_layout", "clips_swipe_refresh_container")

    fun isInShorts(root: AccessibilityNodeInfo, pkg: String): Boolean {
        val screen = Rect(); root.getBoundsInScreen(screen)
        if (screen.width() <= 0 || screen.height() <= 0 || screen.width() > screen.height()) return false
        return when {
            pkg == YOUTUBE -> YT_REGULAR.none { visible(root, pkg, it) } && YT_SHORTS.any { large(root, pkg, it, screen) }
            pkg == INSTAGRAM -> IG_REELS.any { large(root, pkg, it, screen) }
            // Facebook and TikTok hide their view ids, so look for a full-height pager with the action buttons stacked on the right.
            pkg in FACEBOOK || pkg in TIKTOK -> verticalFeed(root, screen)
            else -> false
        }
    }

    private fun visible(root: AccessibilityNodeInfo, pkg: String, id: String) =
        root.findAccessibilityNodeInfosByViewId("$pkg:id/$id").any { it.isVisibleToUser }

    /** Small "reel" shelves and previews on a home feed don't count: the view must fill most of the screen. */
    private fun large(root: AccessibilityNodeInfo, pkg: String, id: String, screen: Rect) =
        root.findAccessibilityNodeInfosByViewId("$pkg:id/$id").any {
            val r = Rect(); it.getBoundsInScreen(r)
            it.isVisibleToUser && r.height() >= screen.height() * 0.6f && r.width() >= screen.width() * 0.9f
        }

    private fun verticalFeed(root: AccessibilityNodeInfo, screen: Rect): Boolean {
        var pager = false
        val rail = HashMap<String, Int>() // button kind -> centre height on screen
        walkNodes(root, 16, 400) { n, r ->
            val cls = n.className?.toString() ?: ""
            if ((n.isScrollable || cls.contains("ViewPager")) && r.height() >= screen.height() * 0.7f && r.width() >= screen.width() * 0.9f) pager = true
            val d = n.contentDescription?.toString()?.lowercase()
            if (d != null && r.centerX() > screen.left + screen.width() * 0.75f) {
                RAIL.entries.firstOrNull { e -> e.value.any { d.contains(it) } }?.let { rail[it.key] = r.centerY() }
            }
        }
        // A normal feed has these buttons side by side, so they are at about the same height.
        val ys = rail.values.sorted()
        return pager && ys.size >= 2 && ys.last() - ys.first() > screen.height() * 0.05f
    }
}

/** A bounded walk over the visible part of an app's screen. */
internal fun walkNodes(root: AccessibilityNodeInfo, maxDepth: Int, maxNodes: Int, visit: (AccessibilityNodeInfo, Rect) -> Unit) {
    var count = 0
    fun walk(n: AccessibilityNodeInfo?, depth: Int) {
        if (n == null || depth > maxDepth || count >= maxNodes || !n.isVisibleToUser) return
        count++
        val r = Rect(); n.getBoundsInScreen(r)
        visit(n, r)
        for (i in 0 until n.childCount) walk(n.getChild(i), depth + 1)
    }
    walk(root, 0)
}
