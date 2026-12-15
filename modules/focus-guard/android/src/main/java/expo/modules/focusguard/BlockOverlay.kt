package expo.modules.focusguard

import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.os.Build
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** Full-screen "stay focused" screen drawn over the blocked app. Needs the "display over other apps" permission. */
class BlockOverlay(private val ctx: Context) {
    private val wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private var root: View? = null
    private var nameView: TextView? = null
    private var timeView: TextView? = null
    private var sub = ""
    val visible get() = root != null

    private fun dp(v: Int) = (v * ctx.resources.displayMetrics.density).toInt()
    private fun msg(app: String) = "$app is blocked right now."

    private fun goHome() {
        ctx.startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    fun show(appName: String) {
        if (root != null) { nameView?.text = msg(appName); return }
        val col = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            setBackgroundColor(0xFF121317.toInt()); setPadding(dp(32), dp(32), dp(32), dp(32))
        }
        fun tv(t: String, size: Float, color: Int = 0xFFECEEF2.toInt(), bold: Boolean = false) = TextView(ctx).apply {
            text = t; textSize = size; setTextColor(color); gravity = Gravity.CENTER
            if (bold) setTypeface(typeface, Typeface.BOLD)
        }
        col.addView(tv("\uD83C\uDFAF", 56f))
        col.addView(tv("Stay focused", 26f, bold = true))
        nameView = tv(msg(appName), 16f, 0xFFA0A6B1.toInt()).also { col.addView(it) }
        timeView = tv(sub, 44f, 0xFF8B86FF.toInt(), true).also { col.addView(it) }
        fun btn(t: String, onClick: () -> Unit) = Button(ctx).apply { text = t; setOnClickListener { onClick() } }
        val lp = { LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(16) } }
        col.addView(btn("Go to home screen") { goHome() }, lp())
        col.addView(btn("Back to FocusFlow") {
            ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.let { ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }, lp())
        val type = if (Build.VERSION.SDK_INT >= 26) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.OPAQUE
        )
        try { wm.addView(col, params); root = col } catch (e: Exception) { goHome() } // fallback: send the user home
    }

    fun setSub(t: String) { sub = t; timeView?.text = t }

    fun hide() {
        root?.let { try { wm.removeView(it) } catch (_: Exception) {} }
        root = null; nameView = null; timeView = null
    }
}
