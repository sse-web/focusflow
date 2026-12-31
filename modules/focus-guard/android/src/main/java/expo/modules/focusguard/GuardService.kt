package expo.modules.focusguard

import android.app.*
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import java.util.Calendar

/**
 * Watches which app is in front (Usage Access) and covers it with the block screen when the rules say so.
 * It reads its rules from the config the app saved, so it keeps working when the app itself is closed.
 */
private val UNINSTALL_SCREENS = setOf(
    "com.android.settings", "com.android.vending", "com.android.packageinstaller", "com.google.android.packageinstaller",
    "com.samsung.android.packageinstaller", "com.miui.packageinstaller", "com.miui.securitycenter", "com.coloros.packageinstaller",
    "com.oplus.packageinstaller", "com.oplus.appdetail", "com.vivo.packageinstaller", "com.huawei.packageinstaller",
    "com.hihonor.packageinstaller", "com.transsion.packageinstaller", "com.oplus.safecenter", "com.coloros.safecenter",
    "com.iqoo.secure", "com.lenovo.security")

class GuardService : Service() {
    private val mainHandler = Handler(Looper.getMainLooper())
    private lateinit var workerThread: HandlerThread
    private lateinit var handler: Handler
    private lateinit var overlay: BlockOverlay
    private var raw: String? = null
    @Volatile private var cfg: Config = Guard.parse(null)
    @Volatile private var configDirty = true
    private val prefsListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        if (key == "config") {
            configDirty = true
            if (::handler.isInitialized && !stopped) { handler.removeCallbacks(loop); handler.post(loop) }
        }
    }
    @Volatile private var ignored = emptySet<String>()
    @Volatile private var allowed = emptySet<String>()
    @Volatile private var strictSet = emptySet<String>()
    private var setsAt = 0L
    private var current = ""
    private var lastTs = 0L
    private var labelPkg = ""
    private var labelText = ""
    @Volatile private var stopped = false
    private var wasRunning = false
    private var hintPkg = ""
    private var hintAt = 0L
    private var lastEventAt = 0L // time of the newest app-switch event seen by poll()
    private var clearTicks = 0   // how many checks in a row said "nothing to block" while the block screen is up
    private val launchable = HashMap<String, Boolean>()
    private val resumed = HashSet<String>() // activities of `current` that are resumed; empty = it is paused
    private var screenOn = true
    private var countPkg = ""               // the timed app that was being counted at the last check
    private var countAt = 0L

    /** The app the block screen is covering, so the accessibility service doesn't draw a second screen over it. */
    @Volatile var blockingPkg = ""
        private set

    /** Whether this app is blocked right now, even if it is not the app in front (floating or split window). */
    fun isBlocked(pkg: String): Boolean {
        val now = System.currentTimeMillis()
        if (!cfg.enabled || pkg in ignored) return false
        if (cfg.timerFor(pkg) != null && pkg !in allowed && AppTimerManager.isInCooldown(this, pkg, now)) return true
        return Guard.shouldBlock(pkg, cfg, ignored, allowed, strictSet, now) && !Guard.isUnlocked(this, pkg, now)
    }

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            val isOn = i.action == Intent.ACTION_SCREEN_ON
            handler.post {
                screenOn = isOn
                countPkg = "" // never count across a screen-off gap
                if (!screenOn) StudyState.clear()
                else if (!stopped) { handler.removeCallbacks(loop); handler.post(loop) }
            }
        }
    }

    /** True for real apps (they have a launcher icon). Pop-ups, keyboards, recorders and other system windows are not. */
    private fun isLaunchable(pkg: String): Boolean = launchable.getOrPut(pkg) { packageManager.getLaunchIntentForPackage(pkg) != null }

    companion object {
        @Volatile var instance: GuardService? = null
        private const val HINT = "hint"
    }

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
    override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
        // Look at new rules at once, so starting a session pauses a floating video without waiting for the slow idle check.
        handler.removeCallbacks(loop); handler.post(loop)
        return START_STICKY
    }

    override fun onCreate() {
        super.onCreate()
        instance = this
        workerThread = HandlerThread("FocusFlowGuard").apply { start() }
        handler = Handler(workerThread.looper)
        startForegroundNow()
        overlay = BlockOverlay(this)
        getSharedPreferences("focusguard", Context.MODE_PRIVATE).registerOnSharedPreferenceChangeListener(prefsListener)
        lastTs = System.currentTimeMillis() - 2 * 3600_000L
        screenOn = (getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive
        val screen = IntentFilter().apply { addAction(Intent.ACTION_SCREEN_OFF); addAction(Intent.ACTION_SCREEN_ON) }
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(screenReceiver, screen, Context.RECEIVER_NOT_EXPORTED) else registerReceiver(screenReceiver, screen)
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

    private fun setCurrent(p: String) { if (p != current) { current = p; resumed.clear() } }

    @Suppress("DEPRECATION")
    private fun poll() {
        val usm = getSystemService(USAGE_STATS_SERVICE) as UsageStatsManager
        val now = System.currentTimeMillis()
        val events = try { usm.queryEvents(lastTs, now) } catch (_: Exception) { return }
        val e = UsageEvents.Event()
        // API 29 renamed these events; older phones send the same values under the old names.
        val resume = if (Build.VERSION.SDK_INT >= 29) UsageEvents.Event.ACTIVITY_RESUMED else UsageEvents.Event.MOVE_TO_FOREGROUND
        val pause = if (Build.VERSION.SDK_INT >= 29) UsageEvents.Event.ACTIVITY_PAUSED else UsageEvents.Event.MOVE_TO_BACKGROUND
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            val p = e.packageName ?: continue
            if (p in ignored) continue
            if (e.eventType == resume) {
                setCurrent(p); resumed.remove(HINT); resumed.add(e.className ?: ""); lastEventAt = e.timeStamp
            } else if (e.eventType == pause && p == current) {
                // A pause does not change which app is "in front" for blocking. It only stops the usage timer.
                resumed.remove(e.className ?: ""); resumed.remove(HINT)
            }
        }
        lastTs = now - 1000
    }

    /** Adds the time since the last check to the timer of the app in front, if it really is being used. */
    private fun count(rule: AppTimerRule?, blocked: Boolean, now: Long) {
        val tick = SystemClock.elapsedRealtime()
        val using = rule != null && !blocked && screenOn && resumed.isNotEmpty() &&
            !getSystemService(KeyguardManager::class.java).isKeyguardLocked &&
            !(rule.exemptStudy && StudyState.isStudying(rule.pkg, now))
        if (rule != null && using && countPkg == rule.pkg) AppTimerManager.addUsage(this, rule, (tick - countAt).coerceIn(0L, 2000L), now)
        countPkg = if (rule != null && using) rule.pkg else ""
        countAt = tick
    }

    /** Returns the delay before the next check. */
    private fun tick(): Long {
        val now = System.currentTimeMillis()
        if (configDirty) {
            configDirty = false
            val r = Guard.rawConfig(this)
            if (r != raw) { raw = r; cfg = Guard.parse(r) }
        }
        if (!cfg.enabled) { MediaHush.release(this); mainHandler.post { overlay.hide() }; blockingPkg = ""; stopped = true; stopSelf(); return 0L }
        if (now - setsAt > 60_000 || setsAt == 0L) {
            ignored = Guard.ignored(this); allowed = Guard.alwaysAllowed(this); strictSet = Guard.strictBlocked(this); setsAt = now
        }
        // A session has just started or resumed: pause whatever is playing, including a floating (PiP) video.
        val running = Guard.focusActive(cfg, now) && cfg.focusRunning
        if (running && !wasRunning) MediaHush.pauseOnce(this, mainHandler)
        wasRunning = running
        poll()
        // Strict session: leave any screen that can uninstall or force-stop (including translucent launcher uninstall dialogs).
        if (now < cfg.protectUntil && current in UNINSTALL_SCREENS) {
            try {
                val kick = packageManager.getLaunchIntentForPackage(packageName)
                    ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
                    ?: Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(kick)
            } catch (_: Exception) {}
        }
        // The accessibility hint is a head start, nothing more. It can only raise the block screen early, and only for a real app that is
        // blocked. It never changes the foreground app to anything else, so a pop-up, the screen recorder or another system window
        // cannot make the block screen think the blocked app is gone. The usage events above stay the source of truth.
        if (hintPkg.isNotEmpty() && hintPkg != current && now - hintAt < 1500 && hintAt > lastEventAt && hintPkg !in ignored && isLaunchable(hintPkg) &&
            (Guard.shouldBlock(hintPkg, cfg, ignored, allowed, strictSet, now) ||
                (cfg.timerFor(hintPkg) != null && AppTimerManager.isInCooldown(this, hintPkg, now)))) { setCurrent(hintPkg); resumed.add(HINT) }

        val session = Guard.focusActive(cfg, now) || Guard.activeSchedule(cfg, Calendar.getInstance()) != null
        val busy = session || cfg.appTimers.any { it.enabled } || cfg.scrollLimit.enabled
        val sessionBlock = session && current.isNotEmpty() && Guard.shouldBlock(current, cfg, ignored, allowed, strictSet, now) && !Guard.isUnlocked(this, current, now)
        // Home, phone, messages and FocusFlow itself are never timed.
        val rule = if (current in allowed) null else cfg.timerFor(current)
        count(rule, sessionBlock || (rule != null && AppTimerManager.isInCooldown(this, rule.pkg, now)), now)
        val timer = rule?.let { AppTimerManager.read(this, it.pkg, now) }?.takeIf { it.cooldownUntil > now }

        if (timer != null || sessionBlock) {
            clearTicks = 0
            val was = blockingPkg.isNotEmpty()
            val pkgName = current
            val appLabel = label(pkgName)
            if (timer != null) {
                // A cooldown can't be unlocked, so it wins over an ordinary block.
                val minutes = AppTimerManager.cooldownMinutes(timer.strikeCount)
                val left = ((timer.cooldownUntil - now + 999) / 1000).toInt()
                val progress = (timer.cooldownUntil - now) / (minutes * 60_000f)
                val sub = cfg.label("timeLeft", "{mm}:{ss} left")
                    .replace("{mm}", "%02d".format(left / 60))
                    .replace("{ss}", "%02d".format(left % 60))
                val strike = cfg.label("strike", "Cooldown #{n} · {m} min").replace("{n}", timer.strikeCount.toString()).replace("{m}", minutes.toString())
                val heading = cfg.label("timerHeading", "APP TIMER COOLDOWN")
                mainHandler.post {
                    if (stopped) return@post
                    overlay.setProgress(progress)
                    overlay.setSub(sub)
                    overlay.show(appLabel, pkgName, heading, strike, false)
                }
            } else {
                val focus = Guard.focusActive(cfg, now)
                val sc = if (focus) null else Guard.activeSchedule(cfg, Calendar.getInstance())
                val heading = when {
                    focus -> cfg.label("focusHeading", "FOCUS MODE ON")
                    sc?.bedtime == true -> cfg.label("bedtimeHeading", "BEDTIME MODE")
                    sc != null && sc.name.isNotBlank() -> sc.name.uppercase() + " ON"
                    else -> cfg.label("scheduleHeading", "SCHEDULE ON")
                }
                val message = if (sc?.bedtime == true) cfg.label("bedtimeMsg", "Time to wind down. Sleep well and come back fresh.")
                    else cfg.label("focusMsg", "Stay with it. Your future self will thank you.")
                val canUnlock = cfg.unlock != "off" && !(cfg.strict && focus)
                val progress = Guard.progress(cfg, now)
                val sub = Guard.subText(cfg, now)
                mainHandler.post {
                    if (stopped) return@post
                    overlay.setProgress(progress)
                    overlay.setSub(sub)
                    overlay.show(appLabel, pkgName, heading, message, canUnlock)
                }
            }
            blockingPkg = pkgName
            MediaHush.hold(this, !was)
            if (!was) Guard.recordBlock(this, pkgName, appLabel)
        } else if (!busy || blockingPkg.isEmpty() || ++clearTicks >= 2) {
            // Not blocking any more. While something is being watched, wait for two checks in a row before taking the screen away.
            if (blockingPkg.isNotEmpty()) MediaHush.release(this)
            mainHandler.post { overlay.hide() }
            clearTicks = 0; blockingPkg = ""
        }
        return when {
            !screenOn -> 4000L
            session || blockingPkg.isNotEmpty() -> 200L
            busy -> 500L
            else -> 4000L
        }
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        stopped = true
        if (::handler.isInitialized) handler.removeCallbacksAndMessages(null)
        if (::workerThread.isInitialized) workerThread.quitSafely()
        mainHandler.removeCallbacksAndMessages(null)
        runCatching { getSharedPreferences("focusguard", Context.MODE_PRIVATE).unregisterOnSharedPreferenceChangeListener(prefsListener) }
        runCatching { unregisterReceiver(screenReceiver) }
        StudyState.clear()
        MediaHush.release(this)
        if (::overlay.isInitialized) overlay.hide()
        super.onDestroy()
    }
}
