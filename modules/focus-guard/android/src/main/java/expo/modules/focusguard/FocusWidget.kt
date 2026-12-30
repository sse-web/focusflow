package expo.modules.focusguard

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject

/** Home screen widget: live countdown, today's minutes and streak, with a Start button. */
class FocusWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { render(context, manager, it) }
    }

    companion object {
        /** Asks the launcher to place the widget. False when this phone's launcher can't do that. */
        fun pin(ctx: Context): Boolean {
            if (android.os.Build.VERSION.SDK_INT < 26) return false
            val mgr = AppWidgetManager.getInstance(ctx)
            if (!mgr.isRequestPinAppWidgetSupported) return false
            return mgr.requestPinAppWidget(ComponentName(ctx, FocusWidget::class.java), null, null)
        }

        private const val PREFS = "focusflow_widget"
        private const val BASE = "sse.world.focusflow://widget"

        /** Called from JavaScript whenever the timer or stats change. */
        fun save(ctx: Context, json: String) {
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("state", json).apply()
            StatWidget.refresh(ctx)
            val mgr = AppWidgetManager.getInstance(ctx)
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, FocusWidget::class.java))
            if (ids.isEmpty()) return
            ids.forEach { render(ctx, mgr, it) }
            scheduleEndRefresh(ctx, ids)
        }

        private fun state(ctx: Context): JSONObject =
            try { JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("state", "{}") ?: "{}") } catch (e: Exception) { JSONObject() }

        /** Wakes the widget once when the running session ends, so it does not keep showing a finished timer. */
        private fun scheduleEndRefresh(ctx: Context, ids: IntArray) {
            val st = state(ctx)
            val endAt = st.optLong("endAt", 0L)
            if (!st.optBoolean("running") || endAt <= System.currentTimeMillis()) return
            val intent = Intent(ctx, FocusWidget::class.java)
                .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
            val pi = PendingIntent.getBroadcast(ctx, 7, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            (ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager).set(AlarmManager.RTC, endAt + 1000, pi)
        }

        private fun open(ctx: Context, code: Int, path: String): PendingIntent {
            val i = Intent(Intent.ACTION_VIEW, Uri.parse("$BASE/$path")).setPackage(ctx.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        }

        private fun render(ctx: Context, mgr: AppWidgetManager, id: Int) {
            val st = state(ctx)
            val running = st.optBoolean("running")
            val paused = st.optBoolean("paused")
            val focusMode = st.optString("mode", "focus") == "focus"
            val endAt = st.optLong("endAt", 0L)
            val leftSec = st.optInt("leftSec", 1500)
            val now = System.currentTimeMillis()
            val live = running && endAt > now

            val v = RemoteViews(ctx.packageName, R.layout.ff_widget)
            if (live) {
                v.setViewVisibility(R.id.ff_chrono, View.VISIBLE)
                v.setViewVisibility(R.id.ff_time, View.GONE)
                v.setChronometerCountDown(R.id.ff_chrono, true)
                v.setChronometer(R.id.ff_chrono, SystemClock.elapsedRealtime() + (endAt - now), null, true)
            } else {
                v.setViewVisibility(R.id.ff_chrono, View.GONE)
                v.setViewVisibility(R.id.ff_time, View.VISIBLE)
                val s = if (running) 0 else leftSec
                v.setTextViewText(R.id.ff_time, String.format("%02d:%02d", s / 60, s % 60))
            }
            v.setTextViewText(R.id.ff_status, when {
                live -> if (focusMode) "Focusing" else "Break"
                running -> "Session complete"
                paused -> "Paused"
                else -> "Ready to focus"
            })
            v.setTextViewText(R.id.ff_info, "${st.optInt("todayMin")} / ${st.optInt("goal", 120)} min today  |  ${st.optInt("streak")}-day streak")
            v.setTextViewText(R.id.ff_action, if (live) "Open" else "Start")
            v.setOnClickPendingIntent(R.id.ff_root, open(ctx, 1, "home"))
            v.setOnClickPendingIntent(R.id.ff_action, if (live) open(ctx, 2, "focus") else open(ctx, 3, "focus?start=1"))
            mgr.updateAppWidget(id, v)
        }
    }
}
