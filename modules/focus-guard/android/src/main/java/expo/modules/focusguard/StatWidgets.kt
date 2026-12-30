package expo.modules.focusguard

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Small widgets drawn from the same saved state as FocusWidget. */
abstract class StatWidget : AppWidgetProvider() {
    /** Title, big text, small text, and progress from 0 to 100. */
    abstract fun content(st: JSONObject): Array<Any>

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val raw = context.getSharedPreferences("focusflow_widget", Context.MODE_PRIVATE).getString("state", "{}") ?: "{}"
        val st = try { JSONObject(raw) } catch (e: Exception) { JSONObject() }
        val c = content(st)
        val open = Intent(Intent.ACTION_VIEW, Uri.parse("sse.world.focusflow://widget/home"))
            .setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val pi = PendingIntent.getActivity(context, 11, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        ids.forEach {
            val v = RemoteViews(context.packageName, R.layout.ff_stat_widget)
            v.setTextViewText(R.id.ff_stat_title, c[0] as String)
            v.setTextViewText(R.id.ff_stat_big, c[1] as String)
            v.setTextViewText(R.id.ff_stat_small, c[2] as String)
            v.setProgressBar(R.id.ff_stat_bar, 100, c[3] as Int, false)
            v.setOnClickPendingIntent(R.id.ff_stat_root, pi)
            manager.updateAppWidget(it, v)
        }
    }

    companion object {
        fun refresh(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            listOf(TodayWidget(), LevelWidget()).forEach {
                val ids = mgr.getAppWidgetIds(ComponentName(ctx, it.javaClass))
                if (ids.isNotEmpty()) it.onUpdate(ctx, mgr, ids)
            }
        }
    }
}

class TodayWidget : StatWidget() {
    override fun content(st: JSONObject): Array<Any> {
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        val min = if (st.optString("date") == today) st.optInt("todayMin") else 0
        val goal = st.optInt("goal", 120).coerceAtLeast(1)
        return arrayOf("Today", "${min / 60}h ${min % 60}m", "${st.optInt("streak")}-day streak", (min * 100 / goal).coerceAtMost(100))
    }
}

class LevelWidget : StatWidget() {
    override fun content(st: JSONObject): Array<Any> =
        arrayOf(st.optString("title", "Spark"), "Level ${st.optInt("level", 1)}", "${st.optInt("xp")} / ${st.optInt("nextXp", 100)} XP", st.optInt("levelPct"))
}
