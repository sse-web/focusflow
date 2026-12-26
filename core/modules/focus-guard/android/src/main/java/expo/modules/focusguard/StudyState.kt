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
