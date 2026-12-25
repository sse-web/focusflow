package expo.modules.focusguard

/**
 * Whether the video on screen right now is study content. Kept in memory only: no screen text is ever stored, logged or sent.
 * A short grace time means a passing overlay or a quick scroll does not drop the study status.
 */
object StudyState {
    private const val GRACE_MS = 3000L
    private data class Snapshot(val pkg: String, val isStudy: Boolean, val updatedAt: Long)
    @Volatile private var snapshot: Snapshot? = null

    private val lastStudy = java.util.concurrent.ConcurrentHashMap<String, Long>()

    /** For the app's label only: the user has left the video by the time they read it. */
    fun recentlyStudied(pkg: String, now: Long): Boolean = now - (lastStudy[pkg] ?: 0L) < 60_000L

    fun set(pkg: String, isStudy: Boolean) { if (isStudy) lastStudy[pkg] = System.currentTimeMillis(); snapshot = Snapshot(pkg, isStudy, System.currentTimeMillis()) }

    /** The same player is still on screen but its title can't be read (full screen, comments open): keep a study verdict. */
    fun hold(pkg: String) { if (isStudying(pkg, System.currentTimeMillis())) set(pkg, true) }

    fun clear() { snapshot = null }

    fun isStudying(pkg: String, now: Long): Boolean {
        val s = snapshot ?: return false
        return s.pkg == pkg && s.isStudy && now - s.updatedAt < GRACE_MS
    }
}

/** On-device, case-insensitive matching of the video's title and channel against the user's study words and channels. */
object StudyClassifier {
    data class Result(val isStudy: Boolean, val isStudyLive: Boolean)

    private val LIVE = Regex("(?<![\\p{L}\\p{N}])(live|watching now)(?![\\p{L}\\p{N}])")

    /** Other spellings of a word. They apply only while the user keeps that word in the list. */
    private val ALIASES = mapOf(
        "maths" to listOf("math", "गणित"), "jee" to listOf("iitjee"), "physics" to listOf("भौतिकी"),
        "chemistry" to listOf("रसायन"), "chapter" to listOf("अध्याय")
    )

    /** Whole words, plurals and attached numbers ("JEE2027") included, so "class" still does not match "classic". */
    private fun hasWord(text: String, word: String): Boolean =
        Regex("(?<![\\p{L}\\p{M}])" + Regex.escape(word) + "(?:es|s)?(?![\\p{L}\\p{M}])").containsMatchIn(text)

    fun classify(texts: List<String>, keywords: List<String>, channels: List<String>): Result {
        val all = texts.joinToString("\n").lowercase()
        val keyword = keywords.any { it.isNotBlank() && it.trim().lowercase().let { w -> (listOf(w) + ALIASES[w].orEmpty()).any { a -> hasWord(all, a) } } }
        val channel = channels.any { it.isNotBlank() && hasWord(all, it.trim().lowercase()) }
        val study = keyword || channel
        // A live stream counts only when it also has a study word or a trusted channel. "Live" alone is not study.
        return Result(study, study && LIVE.containsMatchIn(all))
    }
}
