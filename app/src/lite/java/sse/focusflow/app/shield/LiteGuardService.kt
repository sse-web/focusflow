package sse.focusflow.app.shield

import android.app.*
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import kotlinx.coroutines.*
import sse.focusflow.app.MainActivity
import sse.focusflow.app.R
import sse.focusflow.app.data.BlockStats

/**
 * Lite build blocker. Watches which app is in front using Usage Access and covers it with the block
 * screen (display over other apps). Needs no Accessibility permission.
 */
class LiteGuardService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private lateinit var overlay: BlockOverlay
    private var ignored = emptySet<String>()
    private var allowed = emptySet<String>()
    private var strictSet = emptySet<String>()
    private var current = ""
    private var lastTs = 0L
    private var labelPkg = ""
    private var labelText = ""

    override fun onBind(i: Intent?): IBinder? = null
    override fun onStartCommand(i: Intent?, f: Int, id: Int) = START_STICKY

    override fun onCreate() {
        super.onCreate()
        getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel("shield_guard", "Shield", NotificationManager.IMPORTANCE_MIN))
        val n = NotificationCompat.Builder(this, "shield_guard").setSmallIcon(R.drawable.ic_stat_focus)
            .setContentTitle("FocusFlow Shield is on").setContentText("Guarding against distracting apps during focus")
            .setOngoing(true).setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
            .build()
        val type = when {
            Build.VERSION.SDK_INT >= 34 -> ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            Build.VERSION.SDK_INT >= 29 -> ServiceInfo.FOREGROUND_SERVICE_TYPE_MANIFEST
            else -> 0
        }
        ServiceCompat.startForeground(this, 7, n, type)
        overlay = BlockOverlay(this, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY) {
            startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
        refreshSets()
        scope.launch { ShieldStore.config.collect { refreshSets() } }
        scope.launch { loop() }
    }

    private fun refreshSets() {
        ignored = ShieldEngine.ignored(this); allowed = ShieldEngine.alwaysAllowed(this); strictSet = ShieldEngine.strictBlocked(this)
    }

    private fun label(pkg: String): String {
        if (pkg != labelPkg) {
            labelPkg = pkg
            labelText = runCatching { packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString() }.getOrDefault(pkg)
        }
        return labelText
    }

    private suspend fun loop() = coroutineScope {
        val usm = getSystemService(UsageStatsManager::class.java)
        lastTs = System.currentTimeMillis() - 2 * 3600_000L
        while (isActive) {
            poll(usm)
            val cfg = ShieldStore.config.value
            val busy = cfg.enabled && (ShieldEngine.focusActive() || ShieldEngine.activeSchedule(cfg) != null)
            if (busy && current.isNotEmpty() && ShieldEngine.shouldBlock(current, ignored, allowed, strictSet)) {
                val was = overlay.visible
                overlay.setSub(ShieldEngine.subText())
                overlay.show(label(current))
                if (!was) BlockStats.record()
            } else overlay.hide()
            delay(if (busy) 700 else 4000)
        }
    }

    @Suppress("DEPRECATION")
    private fun poll(usm: UsageStatsManager) {
        val now = System.currentTimeMillis()
        val events = runCatching { usm.queryEvents(lastTs, now) }.getOrNull() ?: return
        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            if (e.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) {
                val p = e.packageName ?: continue
                if (p !in ignored) current = p
            }
        }
        lastTs = now - 1000
    }

    override fun onDestroy() {
        scope.cancel()
        if (::overlay.isInitialized) overlay.hide()
        super.onDestroy()
    }
}
