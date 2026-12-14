package sse.focusflow.app.focus

import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.room.withTransaction
import sse.focusflow.app.MainActivity
import sse.focusflow.app.R
import sse.focusflow.app.shield.Blocker
import sse.focusflow.app.data.AppDb
import sse.focusflow.app.data.SessionEntity
import sse.focusflow.app.shield.ShieldEngine
import sse.focusflow.app.shield.ShieldStore
import kotlinx.coroutines.*
import kotlin.math.ceil
import kotlin.math.roundToInt

class FocusService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val e = FocusEngine
    private lateinit var db: AppDb
    private var title = "Free focus"

    override fun onBind(i: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        db = AppDb.get(this)
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH_RUN, "Focus timer", NotificationManager.IMPORTANCE_LOW))
        nm.createNotificationChannel(NotificationChannel(CH_DONE, "Session finished", NotificationManager.IMPORTANCE_HIGH))
        scope.launch {
            while (isActive) {
                val s = e.state.value
                if (s.running) {
                    val left = ceil((s.endAt - System.currentTimeMillis()) / 1000.0).toInt()
                    if (left <= 0) onFinish() else e.state.value = s.copy(leftSec = left)
                }
                delay(250)
            }
        }
    }

    override fun onStartCommand(i: Intent?, flags: Int, startId: Int): Int {
        val a = i?.action
        if (ShieldStore.config.value.strict && ShieldEngine.focusActive() && (a == ACTION_PAUSE || a == ACTION_RESET || a == ACTION_FINISH)) {
            e.message.value = "Strict mode is on: finish the session first."
            return START_NOT_STICKY
        }
        when (i?.action) {
            ACTION_START -> { if (!e.state.value.running) { if (e.state.value.mode == Mode.BREAK) e.reset(Mode.FOCUS); run() } else startFg() }
            ACTION_RESUME -> { if (!e.state.value.running) run() else startFg() }
            ACTION_PAUSE -> pause()
            ACTION_RESET -> { e.reset(e.state.value.mode); stopAll() }
            ACTION_FINISH -> finishEarly()
            ACTION_SKIP -> { e.reset(Mode.FOCUS); stopAll() }
            else -> stopAll()
        }
        return START_NOT_STICKY
    }

    private fun run() {
        Blocker.ensureRunning(this)
        val s = e.state.value
        e.state.value = s.copy(running = true, endAt = System.currentTimeMillis() + s.leftSec * 1000L)
        startFg()
        scope.launch {
            title = e.activeTaskId.value?.let { db.tasks().get(it)?.title } ?: "Free focus"
            notify(NOTIF_ID, notif(e.state.value))
        }
    }

    private fun pause() {
        val s = e.state.value
        if (!s.running) return
        val left = ceil((s.endAt - System.currentTimeMillis()) / 1000.0).toInt().coerceAtLeast(1)
        e.state.value = s.copy(running = false, leftSec = left)
        notify(NOTIF_ID, notif(e.state.value))
    }

    private fun finishEarly() {
        val s = e.state.value
        if (s.mode != Mode.FOCUS) { stopAll(); return }
        val left = if (s.running) ceil((s.endAt - System.currentTimeMillis()) / 1000.0).toInt() else s.leftSec
        e.state.value = s.copy(running = false)
        val m = ((s.totalSec - left) / 60.0).roundToInt()
        scope.launch {
            if (m >= 1) log(m, false) else e.message.value = "Under a minute, nothing logged"
            e.reset(Mode.FOCUS); stopAll()
        }
    }

    private fun onFinish() {
        val s = e.state.value
        e.state.value = s.copy(running = false, leftSec = 0) // stops the ticker re-triggering
        scope.launch {
            if (s.mode == Mode.FOCUS) {
                log(s.totalSec / 60, true)
                e.reset(Mode.BREAK)
                notify(DONE_ID, done("Focus complete 🎉", "Take a ${e.breakMin.value} min break."))
            } else {
                e.reset(Mode.FOCUS)
                notify(DONE_ID, done("Break over", "Ready for the next session?"))
            }
            stopAll()
        }
    }

    /** Adds minutes and a pomodoro to the linked task (if it still exists) and records the session. */
    private suspend fun log(minutes: Int, pomodoro: Boolean) {
        val t = e.activeTaskId.value?.let { db.tasks().get(it) }
        db.withTransaction {
            db.sessions().insert(SessionEntity(taskId = t?.id, subjectTag = t?.subjectTag, minutes = minutes,
                startedAt = System.currentTimeMillis() - minutes * 60_000L, isPomodoro = pomodoro))
            if (t != null) db.tasks().addProgress(t.id, minutes, if (pomodoro) 1 else 0)
        }
        e.message.value = "Logged $minutes min" + (t?.let { " to “${it.title}”" } ?: "")
    }

    private fun startFg() {
        val type = when {
            Build.VERSION.SDK_INT >= 34 -> ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            Build.VERSION.SDK_INT >= 29 -> ServiceInfo.FOREGROUND_SERVICE_TYPE_MANIFEST
            else -> 0
        }
        ServiceCompat.startForeground(this, NOTIF_ID, notif(e.state.value), type)
    }

    private fun stopAll() { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }

    private fun pi(action: String) = PendingIntent.getService(
        this, action.hashCode(), Intent(this, FocusService::class.java).setAction(action),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    private fun openApp() = PendingIntent.getActivity(
        this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    private fun notif(s: TimerState): Notification {
        val b = NotificationCompat.Builder(this, CH_RUN)
            .setSmallIcon(R.drawable.ic_stat_focus)
            .setContentTitle(if (s.mode == Mode.FOCUS) "Focus · $title" else "Break")
            .setContentText(if (s.running) "Stay on task" else "Paused")
            .setOngoing(true).setOnlyAlertOnce(true).setContentIntent(openApp())
        if (!(ShieldStore.config.value.strict && ShieldEngine.focusActive(s))) {
            b.addAction(0, if (s.running) "Pause" else "Resume", pi(if (s.running) ACTION_PAUSE else ACTION_RESUME))
            b.addAction(0, "Stop", pi(ACTION_RESET))
        }
        if (s.running) b.setWhen(s.endAt).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
        else b.setShowWhen(false).setContentText("Paused · ${s.leftSec / 60}:${"%02d".format(s.leftSec % 60)} left")
        return b.build()
    }

    private fun done(t: String, text: String) = NotificationCompat.Builder(this, CH_DONE)
        .setSmallIcon(R.drawable.ic_stat_focus).setContentTitle(t).setContentText(text)
        .setAutoCancel(true).setContentIntent(openApp()).build()

    private fun notify(id: Int, n: Notification) {
        try { NotificationManagerCompat.from(this).notify(id, n) } catch (_: SecurityException) { /* notifications denied */ }
    }

    override fun onDestroy() { scope.cancel(); super.onDestroy() }

    companion object {
        const val ACTION_START = "focus.START"; const val ACTION_RESUME = "focus.RESUME"
        const val ACTION_PAUSE = "focus.PAUSE"; const val ACTION_RESET = "focus.RESET"
        const val ACTION_FINISH = "focus.FINISH"; const val ACTION_SKIP = "focus.SKIP"
        private const val CH_RUN = "focus_run"; private const val CH_DONE = "focus_done"
        private const val NOTIF_ID = 1; private const val DONE_ID = 2

        fun send(c: Context, action: String) {
            val i = Intent(c, FocusService::class.java).setAction(action)
            if (action == ACTION_START || action == ACTION_RESUME) c.startForegroundService(i) else c.startService(i)
        }
    }
}
