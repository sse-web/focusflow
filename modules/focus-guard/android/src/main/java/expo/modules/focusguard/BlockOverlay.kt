package expo.modules.focusguard

import android.animation.ValueAnimator
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Rect
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.net.Uri
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.view.animation.LinearInterpolator
import android.view.animation.OvershootInterpolator
import android.widget.ImageView
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

/** Circular progress ring drawn with a Canvas. It can sweep in from empty, and keeps following the live value while it does. */
private class RingView(ctx: Context) : View(ctx) {
    private var target = 1f
    private var sweeper: ValueAnimator? = null
    var fraction = 1f
        set(v) { field = v.coerceIn(0f, 1f); invalidate() }
    private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = 0xFF1F2130.toInt(); strokeCap = Paint.Cap.ROUND }
    private val arc = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = 0xFF8B86FF.toInt(); strokeCap = Paint.Cap.ROUND }
    private val rect = RectF()

    /** The newest value from the service. While the ring is sweeping in, it only becomes the goal of the sweep. */
    fun live(v: Float) { target = v.coerceIn(0f, 1f); if (sweeper == null) fraction = target }

    fun sweepIn(durationMs: Long, delayMs: Long) {
        fraction = 0f
        sweeper = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = durationMs; startDelay = delayMs; interpolator = DecelerateInterpolator(1.6f)
            addUpdateListener { fraction = target * (it.animatedValue as Float) }
            addListener(object : android.animation.AnimatorListenerAdapter() {
                override fun onAnimationEnd(a: android.animation.Animator) { sweeper = null; fraction = target }
            })
            start()
        }
    }

    fun cancelSweep() { sweeper?.cancel(); sweeper = null }

    override fun onDraw(c: Canvas) {
        val w = resources.displayMetrics.density * 12f
        track.strokeWidth = w; arc.strokeWidth = w
        val pad = w / 2f + 1f
        rect.set(pad, pad, width - pad, height - pad)
        c.drawArc(rect, 0f, 360f, false, track)
        if (fraction > 0f) c.drawArc(rect, -90f, 360f * fraction, false, arc)
    }
}

/** The small turning arc shown around the app's icon while the block screen "loads". */
private class SpinnerView(ctx: Context) : View(ctx) {
    private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = 0xFF1F2130.toInt() }
    private val arc = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = 0xFF8B86FF.toInt(); strokeCap = Paint.Cap.ROUND }
    private val rect = RectF()
    private var angle = 0f
    private val turn = ValueAnimator.ofFloat(0f, 360f).apply {
        duration = 900; repeatCount = ValueAnimator.INFINITE; interpolator = LinearInterpolator()
        addUpdateListener { angle = it.animatedValue as Float; invalidate() }
    }

    fun start() { if (!turn.isStarted) turn.start() }
    fun stop() { turn.cancel() }
    override fun onDetachedFromWindow() { turn.cancel(); super.onDetachedFromWindow() }

    override fun onDraw(c: Canvas) {
        val w = resources.displayMetrics.density * 4f
        track.strokeWidth = w; arc.strokeWidth = w
        rect.set(w, w, width - w, height - w)
        c.drawArc(rect, 0f, 360f, false, track)
        c.drawArc(rect, angle, 110f, false, arc)
    }
}

/** Full-screen "stay focused" screen drawn over the blocked app. Needs the "display over other apps" permission. */
class BlockOverlay(private val ctx: Context, private val accessibility: Boolean = false) {
    private val wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private var root: View? = null
    private var titleView: TextView? = null
    private var timeView: TextView? = null
    private var capView: TextView? = null
    private var pillView: TextView? = null
    private var msgView: TextView? = null
    private var unlockView: TextView? = null
    private var webParams: WindowManager.LayoutParams? = null
    private var compact = false
    private var curPkg = ""
    private var curApp = ""
    private var ring: RingView? = null
    private val handler = Handler(Looper.getMainLooper())
    private var spinner: SpinnerView? = null
    private var sheet: View? = null
    private var iconView: ImageView? = null
    private var parts: List<View> = emptyList()
    private var sub = ""
    private var frac = 1f
    val visible get() = root != null

    private fun dp(v: Int) = (v * ctx.resources.displayMetrics.density).toInt()
    private fun title(app: String) = "$app is locked"

    private fun goHome() {
        ctx.startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    private fun shape(fill: Int, stroke: Int = 0, radiusDp: Int) = GradientDrawable().apply {
        setColor(fill); cornerRadius = dp(radiusDp).toFloat()
        if (stroke != 0) setStroke(dp(1), stroke)
    }

    private fun label(t: String, sizeSp: Float, color: Int, bold: Boolean = false) = TextView(ctx).apply {
        text = t; textSize = sizeSp; setTextColor(color); gravity = Gravity.CENTER
        if (bold) setTypeface(typeface, Typeface.BOLD)
    }

    private fun button(t: String, heightDp: Int, fill: Int, stroke: Int, textColor: Int, bold: Boolean, onClick: () -> Unit) =
        label(t, 16f, textColor, bold).apply {
            background = shape(fill, stroke, 16); isClickable = true; setOnClickListener { onClick() }
        }

    private fun openUnlock() {
        val uri = Uri.parse("sse.world.focusflow://widget/unlock?pkg=${Uri.encode(curPkg)}&app=${Uri.encode(curApp)}")
        ctx.startActivity(Intent(Intent.ACTION_VIEW, uri).setPackage(ctx.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    fun show(appName: String, pkg: String, heading: String, message: String, canUnlock: Boolean) {
        curPkg = pkg; curApp = appName
        if (root != null) {
            titleView?.text = title(appName); pillView?.text = heading; msgView?.text = message
            unlockView?.visibility = if (canUnlock) View.VISIBLE else View.GONE
            return
        }
        val col = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL
            setBackgroundColor(0xFF0B0C12.toInt()); setPadding(dp(24), dp(56), dp(24), dp(32))
        }
        val wrap = LinearLayout.LayoutParams.WRAP_CONTENT
        val match = LinearLayout.LayoutParams.MATCH_PARENT
        fun lp(w: Int, h: Int, top: Int = 0) = LinearLayout.LayoutParams(w, h).apply { topMargin = dp(top) }

        // status pill
        pillView = label(heading, 12f, 0xFFC9C6FF.toInt(), true).apply {
            letterSpacing = 0.08f; setPadding(dp(14), dp(8), dp(14), dp(8)); background = shape(0xFF1A1B26.toInt(), 0xFF2D3039.toInt(), 99)
        }.also { col.addView(it, lp(wrap, wrap)) }

        // progress ring with the time inside
        val ringBox = FrameLayout(ctx)
        val r = RingView(ctx).also { ring = it; it.live(frac) }
        ringBox.addView(r, FrameLayout.LayoutParams(dp(208), dp(208)))
        val inner = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER }
        timeView = label("", 42f, 0xFFECEEF2.toInt(), true).also { inner.addView(it) }
        capView = label("", 12f, 0xFFA0A6B1.toInt()).apply { letterSpacing = 0.1f }.also { inner.addView(it, lp(wrap, wrap, 6)) }
        ringBox.addView(inner, FrameLayout.LayoutParams(dp(208), dp(208)))
        col.addView(ringBox, lp(dp(208), dp(208), 28))

        // lock badge, title, message
        val badge = label("\uD83D\uDD12", 20f, 0xFFFF7377.toInt()).apply { background = shape(0xFF2A1518.toInt(), 0xFF4A2227.toInt(), 14) }
        col.addView(badge, lp(dp(48), dp(48), 28))
        titleView = label(title(appName), 26f, 0xFFECEEF2.toInt(), true).also { col.addView(it, lp(wrap, wrap, 14)) }
        msgView = label(message, 15f, 0xFFA0A6B1.toInt()).also { col.addView(it, lp(wrap, wrap, 8)) }

        // push the buttons to the bottom
        col.addView(View(ctx), LinearLayout.LayoutParams(match, 0, 1f))
        val primary = button("Back to FocusFlow", 56, 0xFF8B86FF.toInt(), 0, 0xFF14142B.toInt(), true) {
            ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.let { ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }
        col.addView(primary, lp(match, dp(56), 16))
        val secondary = button("Go to home screen", 52, 0x00000000, 0xFF2D3039.toInt(), 0xFFECEEF2.toInt(), false) { goHome() }
        col.addView(secondary, lp(match, dp(52), 12))
        unlockView = label("Need it? Unlock\u2026", 14f, 0xFF8B86FF.toInt(), true).apply {
            setPadding(dp(16), dp(10), dp(16), dp(10)); isClickable = true; setOnClickListener { openUnlock() }
            visibility = if (canUnlock) View.VISIBLE else View.GONE
        }.also { col.addView(it, lp(wrap, wrap, 6)) }

        // Opening sequence: the app's own icon loads on a dark screen, then the blocked screen slides up over it.
        val frame = FrameLayout(ctx).apply { setBackgroundColor(0xFF0B0C12.toInt()) }
        val icon = try { ctx.packageManager.getApplicationIcon(pkg) } catch (_: Exception) { null }
        val splash = FrameLayout(ctx)
        val spin = SpinnerView(ctx)
        val iconImage = ImageView(ctx).apply { setImageDrawable(icon); scaleType = ImageView.ScaleType.FIT_CENTER }
        splash.addView(spin, FrameLayout.LayoutParams(dp(136), dp(136), Gravity.CENTER))
        splash.addView(iconImage, FrameLayout.LayoutParams(dp(76), dp(76), Gravity.CENTER))
        frame.addView(splash, FrameLayout.LayoutParams(match, match))
        frame.addView(col, FrameLayout.LayoutParams(match, match))

        val type = if (accessibility) WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
        else if (Build.VERSION.SDK_INT >= 26) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.OPAQUE
        )
        try {
            wm.addView(frame, params); root = frame; setSub(sub)
            sheet = col; spinner = spin; iconView = iconImage
            parts = listOfNotNull<View>(pillView, ringBox, badge, titleView, msgView, primary, secondary, unlockView)
            playIntro(col, spin, iconImage, hasIcon = icon != null)
        } catch (e: Exception) { goHome() } // fallback: send the user home
    }

    /** icon pops in and the spinner turns, then the blocked screen slides up from the bottom and its parts appear one after another. */
    private fun playIntro(col: View, spin: SpinnerView, iconImage: ImageView, hasIcon: Boolean) {
        val screenH = ctx.resources.displayMetrics.heightPixels.toFloat()
        val wait = if (hasIcon) SPLASH_MS else 0L
        col.translationY = screenH
        parts.forEach { it.alpha = 0f; it.translationY = dp(18).toFloat() }
        ring?.sweepIn(800, wait + 280)
        if (hasIcon) {
            iconImage.alpha = 0f; iconImage.scaleX = 0.6f; iconImage.scaleY = 0.6f
            spin.start()
            iconImage.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(260).setInterpolator(OvershootInterpolator(1.3f)).start()
        }
        handler.postDelayed({
            col.animate().translationY(0f).setDuration(420).setInterpolator(DecelerateInterpolator(2.2f)).start()
            if (hasIcon) iconImage.animate().alpha(0f).scaleX(0.9f).scaleY(0.9f).setDuration(320).start()
            parts.forEachIndexed { i, v ->
                v.animate().alpha(1f).translationY(0f).setStartDelay(200L + i * 70L).setDuration(300).setInterpolator(DecelerateInterpolator()).start()
            }
            handler.postDelayed({ spin.stop() }, 500)
        }, wait)
    }

    fun setProgress(f: Float) { frac = f; ring?.live(f) }

    fun setSub(t: String) {
        sub = t
        val left = t.endsWith(" left")
        timeView?.text = if (left) t.removeSuffix(" left") else t
        timeView?.textSize = if (compact) (if (left) 32f else 18f) else (if (left) 42f else 22f)
        timeView?.visibility = if (compact && t.isBlank()) View.GONE else View.VISIBLE
        capView?.text = if (left) "REMAINING" else ""
        capView?.visibility = if (compact && !left) View.GONE else View.VISIBLE
    }

    /**
     * A compact block screen that covers only the web page (the rectangle given), so the browser's own address bar,
     * tab button and buttons stay usable: the user can close the tab or switch tabs.
     */
    fun showWeb(
        bounds: Rect, host: String, heading: String, message: String, onBack: () -> Unit,
        title: String = "$host is blocked", backText: String = "Go back", appText: String = "Back to FocusFlow"
    ) {
        if (root != null) {
            titleView?.text = title; pillView?.text = heading; msgView?.text = message
            updateRegion(bounds)
            return
        }
        compact = true
        val match = LinearLayout.LayoutParams.MATCH_PARENT
        val wrap = LinearLayout.LayoutParams.WRAP_CONTENT
        fun lp(w: Int, h: Int, top: Int = 0) = LinearLayout.LayoutParams(w, h).apply { topMargin = dp(top) }
        val col = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL
            setBackgroundColor(0xFF0B0C12.toInt()); setPadding(dp(24), dp(20), dp(24), dp(20))
        }
        pillView = label(heading, 12f, 0xFFC9C6FF.toInt(), true).apply {
            letterSpacing = 0.08f; setPadding(dp(14), dp(8), dp(14), dp(8)); background = shape(0xFF1A1B26.toInt(), 0xFF2D3039.toInt(), 99)
        }.also { col.addView(it, lp(wrap, wrap)) }
        col.addView(View(ctx), LinearLayout.LayoutParams(match, 0, 1f))
        col.addView(label("\uD83D\uDD12", 20f, 0xFFFF7377.toInt()).apply { background = shape(0xFF2A1518.toInt(), 0xFF4A2227.toInt(), 14) }, lp(dp(48), dp(48)))
        titleView = label(title, 24f, 0xFFECEEF2.toInt(), true).also { col.addView(it, lp(wrap, wrap, 14)) }
        msgView = label(message, 15f, 0xFFA0A6B1.toInt()).also { col.addView(it, lp(wrap, wrap, 8)) }
        timeView = label("", 32f, 0xFFECEEF2.toInt(), true).also { col.addView(it, lp(wrap, wrap, 14)) }
        capView = label("", 12f, 0xFFA0A6B1.toInt()).apply { letterSpacing = 0.1f }.also { col.addView(it, lp(wrap, wrap, 2)) }
        col.addView(View(ctx), LinearLayout.LayoutParams(match, 0, 1f))
        col.addView(button(backText, 52, 0xFF8B86FF.toInt(), 0, 0xFF14142B.toInt(), true) { onBack() }, lp(match, dp(52)))
        col.addView(button(appText, 48, 0x00000000, 0xFF2D3039.toInt(), 0xFFECEEF2.toInt(), false) {
            ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.let { ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }, lp(match, dp(48), 10))

        val type = if (accessibility) WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
        else if (Build.VERSION.SDK_INT >= 26) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE
        val p = WindowManager.LayoutParams(
            bounds.width(), bounds.height(), type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.OPAQUE
        )
        p.gravity = Gravity.TOP or Gravity.START; p.x = bounds.left; p.y = bounds.top
        try {
            wm.addView(col, p); root = col; webParams = p; setSub(sub)
            sheet = col
            col.translationY = bounds.height().toFloat(); col.alpha = 0f
            col.animate().translationY(0f).alpha(1f).setDuration(380).setInterpolator(DecelerateInterpolator(2.2f)).start()
        } catch (e: Exception) { compact = false }
    }

    /** Follows the page area when the browser moves or resizes it. */
    fun updateRegion(bounds: Rect) {
        val p = webParams ?: return
        val v = root ?: return
        if (p.x == bounds.left && p.y == bounds.top && p.width == bounds.width() && p.height == bounds.height()) return
        p.x = bounds.left; p.y = bounds.top; p.width = bounds.width(); p.height = bounds.height()
        try { wm.updateViewLayout(v, p) } catch (_: Exception) {}
    }

    fun hide() {
        handler.removeCallbacksAndMessages(null)
        ring?.cancelSweep(); spinner?.stop()
        sheet?.animate()?.cancel(); iconView?.animate()?.cancel(); parts.forEach { it.animate().cancel() }
        root?.let { try { wm.removeView(it) } catch (_: Exception) {} }
        root = null; titleView = null; timeView = null; capView = null; ring = null; pillView = null; msgView = null; unlockView = null
        webParams = null; compact = false; spinner = null; sheet = null; iconView = null; parts = emptyList()
    }

    private companion object { const val SPLASH_MS = 520L }
}
