package com.focusflow.app.shield

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import com.focusflow.app.MainActivity

/** Full-screen block screen drawn by the accessibility service (no extra "draw over apps" permission needed). */
class BlockOverlay(private val svc: AccessibilityService) {
    private val wm = svc.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private var root: View? = null
    private var nameView: TextView? = null
    private var timeView: TextView? = null
    private var lastSec = 0

    private fun dp(v: Int) = (v * svc.resources.displayMetrics.density).toInt()
    private fun msg(app: String) = "$app is blocked during your focus session."

    fun show(appName: String) {
        if (root != null) { nameView?.text = msg(appName); return }
        val col = LinearLayout(svc).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            setBackgroundColor(0xFF121317.toInt()); setPadding(dp(32), dp(32), dp(32), dp(32))
        }
        fun tv(t: String, size: Float, color: Int = 0xFFECEEF2.toInt(), bold: Boolean = false) = TextView(svc).apply {
            text = t; textSize = size; setTextColor(color); gravity = Gravity.CENTER
            if (bold) setTypeface(typeface, Typeface.BOLD)
        }
        col.addView(tv("🎯", 56f))
        col.addView(tv("Stay focused", 26f, bold = true))
        nameView = tv(msg(appName), 16f, 0xFFA0A6B1.toInt()).also { col.addView(it) }
        timeView = tv(fmt(lastSec), 44f, 0xFF8B86FF.toInt(), true).also { col.addView(it) }
        fun btn(t: String, onClick: () -> Unit) = Button(svc).apply { text = t; setOnClickListener { onClick() } }
        val lp = { LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(16) } }
        col.addView(btn("Go to home screen") { svc.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME) }, lp())
        col.addView(btn("Back to FocusFlow") {
            svc.startActivity(Intent(svc, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP))
        }, lp())
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.OPAQUE
        )
        try { wm.addView(col, params); root = col }
        catch (e: Exception) { svc.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME) } // fallback: kick the user home
    }

    fun setTime(sec: Int) { lastSec = sec; timeView?.text = fmt(sec) }
    private fun fmt(s: Int) = "%02d:%02d left".format(s / 60, s % 60)

    fun hide() {
        root?.let { try { wm.removeView(it) } catch (_: Exception) {} }
        root = null; nameView = null; timeView = null
    }
}
