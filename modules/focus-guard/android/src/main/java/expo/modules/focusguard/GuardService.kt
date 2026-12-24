package expo.modules.focusguard

import android.app.*
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import java.util.Calendar

/**
 * Watches which app is in front (Usage Access) and covers it with the block screen when the rules say so.
 * It reads its rules from the config the app saved, so it keeps working when the app itself is closed.
 */
class GuardService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private lateinit var overlay: BlockOverlay
    private var raw: String? = null
    private var cfg: Config = Guard.parse(null)
    private var ignored = emptySet<String>()
    private var allowed = emptySet<String>()
    private var strictSet = emptySet<String>()
    private var setsAt = 0L
    private var current = ""
    private var lastTs = 0L
    private var labelPkg = ""
    private var labelText = ""
    private var stopped = false
    private var hintPkg = ""
    private var hintAt = 0L
    private var lastEventAt = 0L // time of the newest app-switch event seen by poll()
    private var clearTicks = 0   // how many checks in a row said "nothing to block" while the block screen is up
    private val launchable = HashMap<String, Boolean>()

    /** True for real apps (they have a launcher icon). Pop-ups, keyboards, recorders and other system windows are not. */
    private fun isLaunchable(pkg: String): Boolean = launchable.getOrPut(pkg) { packageManager.getLaunchIntentForPackage(pkg) != null }

    companion object { @Volatile var instance: GuardService? = null }

    private val loop = object : Runnable {
        override fun run() {
            val delay = try { tick() } catch (_: Throwable) { 2000L }
            if (!stopped) handler.postDelayed(this, delay)
        }
    }

    /** Called by the accessibility service the moment an app's window opens, so the block screen needs no waiting for the next poll. */
    fun hint(pkg: String) {
        handler.post {
            if (stopped) return@post
            hintPkg = pkg; hintAt = System.currentTimeMillis()
            handler.removeCallbacks(loop); handler.post(loop)
        }
    }

    override fun onBind(i: Intent?): IBinder? = null
    override fun onStartCommand(i: Intent?, f: Int, id: Int) = START_STICKY

    override fun onCreate() {
        super.onCreate()
        instance = this
        startForegroundNow()
        overlay = BlockOverlay(this)
        lastTs = System.currentTimeMillis() - 2 * 3600_000L
        handler.post(loop)
    }

    private fun startForegroundNow() {
        val b = if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel("focus_guard", "Shield", NotificationManager.IMPORTANCE_MIN))
            Notification.Builder(this, "focus_guard")
        } else @Suppress("DEPRECATION") Notification.Builder(this)
        b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("FocusFlow Shield is on")
            .setContentText("Guarding against distracting apps during focus").setOngoing(true)
        packageManager.getLaunchIntentForPackage(packageName)?.let {
            b.setContentIntent(PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE))
        }
        val n = b.build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(7, n)
    }

    private fun label(pkg: String): String {
        if (pkg != labelPkg) {
            labelPkg = pkg
            labelText = try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString() } catch (_: Exception) { pkg }
        }
        return labelText
    }

    @Suppress("DEPRECATION")
    private fun poll() {
        val usm = getSystemService(USAGE_STATS_SERVICE) as UsageStatsManager
        val now = System.currentTimeMillis()
        val events = try { usm.queryEvents(lastTs, now) } catch (_: Exception) { return }
        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            if (e.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) {
                val p = e.packageName ?: continue
                if (p !in ignored) { current = p; lastEventAt = e.timeStamp }
            }
        }
        lastTs = now - 1000
    }

    private fun subText(now: Long): String {
        if (Guard.focusActive(cfg, now)) {
            if (!cfg.focusRunning) return "paused"
            val s = ((cfg.endAt - now) / 1000).toInt().coerceAtLeast(0)
            return "%02d:%02d left".format(s / 60, s % 60)
        }
        val sc = Guard.activeSchedule(cfg) ?: return ""
        return "until %02d:%02d".format(sc.end / 60, sc.end % 60)
    }

    private fun progress(now: Long): Float {
        if (!Guard.focusActive(cfg, now) || !cfg.focusRunning || cfg.totalSec <= 0) return 1f
        return (((cfg.endAt - now) / 1000f) / cfg.totalSec).coerceIn(0f, 1f)
    }

    /** Returns the delay before the next check. */
    private fun tick(): Long {
        val now = System.currentTimeMillis()
        val r = Guard.rawConfig(this)
        if (r != raw) { raw = r; cfg = Guard.parse(r) }
        if (!cfg.enabled) { overlay.hide(); stopped = true; stopSelf(); return 0L }
        if (now - setsAt > 60_000 || setsAt == 0L) {
            ignored = Guard.ignored(this); allowed = Guard.alwaysAllowed(this); strictSet = Guard.strictBlocked(this); setsAt = now
        }
        poll()
        // The accessibility hint is a head start, nothing more. It can only raise the block screen early, and only for a real app that is
        // blocked. It never changes the foreground app to anything else, so a pop-up, the screen recorder or another system window
        // cannot make the block screen think the blocked app is gone. The usage events above stay the source of truth.
        if (hintPkg.isNotEmpty() && hintPkg != current && now - hintAt < 1500 && hintAt > lastEventAt && hintPkg !in ignored && isLaunchable(hintPkg) &&
            Guard.shouldBlock(hintPkg, cfg, ignored, allowed, strictSet, now)) current = hintPkg
        val busy = Guard.focusActive(cfg, now) || Guard.activeSchedule(cfg, Calendar.getInstance()) != null
        val blockNow = busy && current.isNotEmpty() && Guard.shouldBlock(current, cfg, ignored, allowed, strictSet, now) && !Guard.isUnlocked(this, current, now)
        if (blockNow) {
            clearTicks = 0
            val was = overlay.visible
            val focus = Guard.focusActive(cfg, now)
            val sc = if (focus) null else Guard.activeSchedule(cfg, Calendar.getInstance())
            val heading = when {
                focus -> "FOCUS MODE ON"
                sc?.bedtime == true -> "BEDTIME MODE"
                sc != null && sc.name.isNotBlank() -> sc.name.uppercase() + " ON"
                else -> "SCHEDULE ON"
            }
            val message = if (sc?.bedtime == true) "Time to wind down. Sleep well and come back fresh." else "Stay with it. Your future self will thank you."
            val canUnlock = cfg.unlock != "off" && !(cfg.strict && focus)
            overlay.setProgress(progress(now))
            overlay.setSub(subText(now))
            overlay.show(label(current), current, heading, message, canUnlock)
            if (!was) Guard.recordBlock(this, current, label(current))
        } else if (!busy || !overlay.visible || ++clearTicks >= 2) {
            // Not blocking any more. While a session is on, wait for two checks in a row (about 0.4 s) before taking the screen away.
            overlay.hide(); clearTicks = 0
        }
        return if (busy) 200L else 4000L
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        stopped = true
        handler.removeCallbacksAndMessages(null)
        if (::overlay.isInitialized) overlay.hide()
        super.onDestroy()
    }
}
