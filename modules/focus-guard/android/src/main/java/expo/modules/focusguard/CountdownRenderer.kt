package expo.modules.focusguard

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Point
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.view.WindowManager
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.text.DateFormat
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.TimeZone

/**
 * Draws the exam countdown picture. Used for the preview and for the real wallpaper.
 * The same drawing code makes the preview in the app, so what the user sees is what the wallpaper will look like.
 */
object CountdownRenderer {

    // ---------- dates ----------
    /** Whole days since 1970 for a calendar date, so two dates can be subtracted without time zone or daylight saving problems. */
    private fun epochDay(y: Int, m: Int, d: Int): Long = GregorianCalendar(TimeZone.getTimeZone("UTC")).apply { clear(); set(y, m - 1, d) }.timeInMillis / 86_400_000L
    private fun epochDay(iso: String): Long { val p = iso.split("-"); return epochDay(p[0].toInt(), p[1].toInt(), p[2].toInt()) }
    private fun today(): Long = Calendar.getInstance().let { epochDay(it.get(Calendar.YEAR), it.get(Calendar.MONTH) + 1, it.get(Calendar.DAY_OF_MONTH)) }
    fun daysLeft(cfg: JSONObject): Long = epochDay(cfg.getString("date")) - today()

    /** Days until the last exam on the picture, so the daily refresh keeps going until all are over. */
    fun lastDaysLeft(cfg: JSONObject): Long {
        val list = cfg.optJSONArray("exams")
        if (cfg.optString("layout") != "all" || list == null || list.length() == 0) return daysLeft(cfg)
        return (0 until list.length()).maxOf { epochDay(list.getJSONObject(it).getString("date")) - today() }
    }

    /** Two exams as rows: name and date on the left, days on the right. */
    private fun drawList(cfg: JSONObject, c: Canvas, w: Int, h: Int) {
        val list = cfg.getJSONArray("exams")
        val n = minOf(list.length(), 2)
        val u = w / 1080f
        val scale = when (cfg.optString("size")) { "small" -> 0.82f; "large" -> 1.15f; else -> 1f }
        val labels = cfg.optJSONObject("labels")
        val rowH = 190f * u * scale
        val gap = 22f * u
        val blockW = minOf(w * 0.86f, 880f * u * scale)
        val blockH = n * rowH + (n - 1) * gap
        val pos = cfg.optString("pos", "mc").padEnd(2, 'c')
        val left = when (pos[1]) { 'l' -> w * 0.07f; 'r' -> w * 0.93f - blockW; else -> (w - blockW) / 2f }
        val topSafe = h * if (cfg.optString("target") == "home") 0.10f else 0.26f
        val wanted = when (pos[0]) { 't' -> topSafe; 'b' -> h - h * 0.13f - blockH; else -> maxOf((h - blockH) / 2f, topSafe) }
        var y = wanted.coerceIn(0f, maxOf(0f, h - blockH))
        val box = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x33FFFFFF }
        for (i in 0 until n) {
            val e = list.getJSONObject(i)
            val days = epochDay(e.getString("date")) - today()
            c.drawRoundRect(RectF(left, y, left + blockW, y + rowH), 28f * u, 28f * u, box)
            val big = when { days > 0 -> days.toString(); days == 0L -> labels?.optString("today") ?: "TODAY"; else -> labels?.optString("done") ?: "DONE" }
            val num = text(rowH * (if (days > 0) 0.5f else 0.24f), Color.WHITE, true).apply { textAlign = Paint.Align.RIGHT }
            val pad = 36f * u
            c.drawText(big, left + blockW - pad, y + rowH / 2f - (num.ascent() + num.descent()) / 2f, num)
            val room = blockW - num.measureText(big) - pad * 3
            val name = text(rowH * 0.24f, Color.WHITE, true).apply { textAlign = Paint.Align.LEFT }
            var title = if (cfg.optBoolean("showName", true)) e.optString("name").uppercase() else ""
            val fit = name.breakText(title, true, room, null)
            if (fit < title.length) title = title.take(maxOf(1, fit - 1)) + "…"
            val dated = cfg.optBoolean("showDate", true)
            c.drawText(title, left + pad, y + rowH * (if (dated) 0.46f else 0.58f), name)
            if (dated) {
                val p = e.getString("date").split("-")
                val date = DateFormat.getDateInstance(DateFormat.MEDIUM).format(GregorianCalendar(p[0].toInt(), p[1].toInt() - 1, p[2].toInt()).time)
                c.drawText(date, left + pad, y + rowH * 0.74f, text(rowH * 0.17f, 0xCCFFFFFF.toInt(), false).apply { textAlign = Paint.Align.LEFT })
            }
            y += rowH + gap
        }
    }

    /** Three to six exams: two columns of cards, shrunk so the block stays between the clock and the bottom edge. */
    private fun drawGrid(cfg: JSONObject, c: Canvas, w: Int, h: Int) {
        val list = cfg.getJSONArray("exams")
        val n = minOf(list.length(), 6)
        val rows = (n + 1) / 2
        val u = w / 1080f
        val labels = cfg.optJSONObject("labels")
        val topSafe = h * if (cfg.optString("target") == "home") 0.10f else 0.30f
        val bottomSafe = h * 0.84f
        val gap = 24f * u
        val scale = when (cfg.optString("size")) { "small" -> 0.85f; "large" -> 1.12f; else -> 1f }
        val cellW = minOf(430f * u * scale, (w * 0.9f - gap) / 2f)
        val cellH = minOf(300f * u * scale, (bottomSafe - topSafe - (rows - 1) * gap) / rows)
        val blockW = cellW * 2 + gap
        val blockH = rows * cellH + (rows - 1) * gap
        val pos = cfg.optString("pos", "mc").padEnd(2, 'c')
        val left = when (pos[1]) { 'l' -> w * 0.05f; 'r' -> w * 0.95f - blockW; else -> (w - blockW) / 2f }
        val top = when (pos[0]) { 't' -> topSafe; 'b' -> bottomSafe - blockH; else -> (topSafe + bottomSafe - blockH) / 2f }
        val box = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x33FFFFFF }
        for (i in 0 until n) {
            val e = list.getJSONObject(i)
            val alone = i == n - 1 && n % 2 == 1 // an odd last card sits in the middle
            val x = if (alone) left + (blockW - cellW) / 2f else left + (i % 2) * (cellW + gap)
            val y = top + (i / 2) * (cellH + gap)
            c.drawRoundRect(RectF(x, y, x + cellW, y + cellH), 30f * u, 30f * u, box)
            val cx = x + cellW / 2f
            val days = epochDay(e.getString("date")) - today()
            val big = when { days > 0 -> days.toString(); days == 0L -> labels?.optString("today") ?: "TODAY"; else -> labels?.optString("done") ?: "DONE" }
            val dated = cfg.optBoolean("showDate", true)
            if (cfg.optBoolean("showName", true)) {
                val name = text(cellH * 0.14f, Color.WHITE, true, 0.05f)
                var title = e.optString("name").uppercase()
                val fit = name.breakText(title, true, cellW * 0.86f, null)
                if (fit < title.length) title = title.take(maxOf(1, fit - 1)) + "…"
                c.drawText(title, cx, y + cellH * 0.23f, name)
            }
            val num = text(cellH * (if (days > 0) 0.40f else 0.20f), Color.WHITE, true)
            if (num.measureText(big) > cellW * 0.86f) num.textSize *= cellW * 0.86f / num.measureText(big)
            c.drawText(big, cx, y + cellH * 0.57f - (num.ascent() + num.descent()) / 2f, num)
            if (dated) {
                val p = e.getString("date").split("-")
                val date = DateFormat.getDateInstance(DateFormat.MEDIUM).format(GregorianCalendar(p[0].toInt(), p[1].toInt() - 1, p[2].toInt()).time)
                c.drawText(date, cx, y + cellH * 0.90f, text(cellH * 0.11f, 0xCCFFFFFF.toInt(), false))
            }
        }
    }

    // ---------- the picture ----------
    fun screen(ctx: Context): Point {
        val wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val p = Point()
        if (Build.VERSION.SDK_INT >= 30) { val b = wm.maximumWindowMetrics.bounds; p.set(b.width(), b.height()) }
        else @Suppress("DEPRECATION") wm.defaultDisplay.getRealSize(p)
        if (p.x > p.y) p.set(p.y, p.x) // wallpapers are portrait
        return p
    }

    private fun themeColors(cfg: JSONObject): IntArray {
        val a = cfg.optJSONArray("colors")
        val fallback = intArrayOf(0xFF2A2B6E.toInt(), 0xFF15163F.toInt(), 0xFF0B0C12.toInt())
        return if (a == null || a.length() != 3) fallback else try { IntArray(3) { Color.parseColor(a.getString(it)) } } catch (_: Exception) { fallback }
    }

    private fun glow(cfg: JSONObject, alpha: Int): Int {
        val c = try { Color.parseColor(cfg.optString("accent", "#8B86FF")) } catch (_: Exception) { Color.parseColor("#8B86FF") }
        return Color.argb(alpha, Color.red(c), Color.green(c), Color.blue(c))
    }

    private fun drawBackground(cfg: JSONObject, c: Canvas, w: Int, h: Int) {
        val photo = if (cfg.optString("bg") == "photo") cfg.optString("image").takeIf { it.isNotEmpty() && File(it).exists() } else null
        val bmp = photo?.let { path ->
            val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeFile(path, o)
            var sample = 1
            while (o.outWidth / (sample * 2) >= w && o.outHeight / (sample * 2) >= h) sample *= 2
            BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = sample })
        }
        val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        if (bmp != null) {
            val scale = maxOf(w / bmp.width.toFloat(), h / bmp.height.toFloat())   // fill the screen, cropping the extra from the centre
            val m = Matrix().apply { postScale(scale, scale); postTranslate((w - bmp.width * scale) / 2f, (h - bmp.height * scale) / 2f) }
            c.drawBitmap(bmp, m, paint)
            paint.color = 0x66000000                                                  // a dark layer so white text stays readable on any photo
            c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
            bmp.recycle()
        } else {
            paint.shader = LinearGradient(0f, 0f, 0f, h.toFloat(), themeColors(cfg), floatArrayOf(0f, 0.5f, 1f), Shader.TileMode.CLAMP)
            c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
            paint.shader = RadialGradient(w * 0.85f, h * 0.12f, w * 0.95f, glow(cfg, 0x55), glow(cfg, 0), Shader.TileMode.CLAMP)
            c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
        }
    }

    private fun text(size: Float, color: Int, bold: Boolean, spacing: Float = 0f) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = size; this.color = color; textAlign = Paint.Align.CENTER; letterSpacing = spacing
        typeface = Typeface.create(Typeface.DEFAULT, if (bold) Typeface.BOLD else Typeface.NORMAL)
        setShadowLayer(size * 0.18f, 0f, size * 0.06f, 0x66000000)
    }

    private fun drawCountdown(cfg: JSONObject, c: Canvas, w: Int, h: Int) {
        val u = w / 1080f // sizes below are written for a 1080 px wide screen
        val days = daysLeft(cfg)
        val labels = cfg.optJSONObject("labels")
        val one = labels?.optString("one") ?: "DAY TO GO"; val many = labels?.optString("many") ?: "DAYS TO GO"
        val todayWord = labels?.optString("today") ?: "TODAY"; val doneWord = labels?.optString("done") ?: "DONE"
        val numSize = u * when (cfg.optString("size")) { "small" -> 190f; "large" -> 380f; else -> 280f }

        val big = when { days > 0 -> days.toString(); days == 0L -> todayWord; else -> doneWord }
        val bigPaint = text(if (days > 0) numSize else numSize * 0.5f, Color.WHITE, true, if (days > 0) -0.02f else 0.04f)
        val label = if (days > 0) (if (days == 1L) one else many) else ""
        val labelPaint = text(u * 46f, 0xDDFFFFFF.toInt(), true, 0.14f)
        val name = if (cfg.optBoolean("showName", true)) cfg.optString("name").uppercase() else ""
        val namePaint = text(u * 50f, 0xF2FFFFFF.toInt(), true, 0.1f)
        val dateText = if (cfg.optBoolean("showDate", true)) DateFormat.getDateInstance(DateFormat.MEDIUM).format(
            GregorianCalendar(cfg.getString("date").split("-")[0].toInt(), cfg.getString("date").split("-")[1].toInt() - 1, cfg.getString("date").split("-")[2].toInt()).time) else ""
        val datePaint = text(u * 42f, 0xCCFFFFFF.toInt(), false, 0.04f)

        val ring = cfg.optBoolean("showRing", true) && days > 0
        val ringD = numSize * 1.75f
        val bigH = if (ring) ringD else numSize * 1.05f
        val gap = u * 30f
        val maxText = w * 0.84f
        val parts = ArrayList<Float>()
        if (name.isNotEmpty()) parts.add(namePaint.textSize * 1.2f)
        parts.add(bigH)
        if (label.isNotEmpty()) parts.add(labelPaint.textSize * 1.2f)
        if (dateText.isNotEmpty()) parts.add(datePaint.textSize * 1.2f)
        val blockH = parts.sum() + gap * (parts.size - 1)
        val blockW = minOf(maxText, maxOf(if (ring) ringD else bigPaint.measureText(big), namePaint.measureText(name), labelPaint.measureText(label), datePaint.measureText(dateText)))

        // Where the block goes. Margins keep it clear of the clock at the top and the gesture bar at the bottom.
        val pos = cfg.optString("pos", "mc").padEnd(2, 'c')
        val mx = w * 0.07f
        val cx = when (pos[1]) { 'l' -> mx + blockW / 2f; 'r' -> w - mx - blockW / 2f; else -> w / 2f }
        // The lock screen's clock is tall, so the block starts lower when the picture is used there.
        val topSafe = h * if (cfg.optString("target") == "home") 0.10f else 0.26f
        val wanted = when (pos[0]) { 't' -> topSafe; 'b' -> h - h * 0.13f - blockH; else -> maxOf((h - blockH) / 2f, topSafe) }
        val top = wanted.coerceIn(0f, maxOf(0f, h - blockH))

        var y = top
        fun center(p: Paint, s: String, boxH: Float) { val base = y + boxH / 2f - (p.ascent() + p.descent()) / 2f; c.drawText(s, cx, base, p); y += boxH + gap }
        if (name.isNotEmpty()) center(namePaint, name, namePaint.textSize * 1.2f)
        // the big number, with a progress ring around it
        val cy = y + bigH / 2f
        if (ring) {
            val sw = u * 16f
            val r = RectF(cx - ringD / 2f + sw, cy - ringD / 2f + sw, cx + ringD / 2f - sw, cy + ringD / 2f - sw)
            val track = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = sw; color = 0x3DFFFFFF }
            c.drawArc(r, 0f, 360f, false, track)
            val total = epochDay(cfg.getString("date")) - epochDay(cfg.optString("created", cfg.getString("date")))
            val frac = if (total <= 0) 1f else ((total - days) / total.toFloat()).coerceIn(0.03f, 1f)
            val arc = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = sw; strokeCap = Paint.Cap.ROUND; color = try { Color.parseColor(cfg.optString("accent", "#8B86FF")) } catch (_: Exception) { 0xFF8B86FF.toInt() } }
            c.drawArc(r, -90f, 360f * frac, false, arc)
        }
        c.drawText(big, cx, cy - (bigPaint.ascent() + bigPaint.descent()) / 2f, bigPaint)
        y += bigH + gap
        if (label.isNotEmpty()) center(labelPaint, label, labelPaint.textSize * 1.2f)
        if (dateText.isNotEmpty()) center(datePaint, dateText, datePaint.textSize * 1.2f)
    }

    fun render(ctx: Context, cfg: JSONObject, w: Int, h: Int): Bitmap {
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        drawBackground(cfg, c, w, h)
        val count = if (cfg.optString("layout") == "all") cfg.optJSONArray("exams")?.length() ?: 0 else 0
        when { count > 2 -> drawGrid(cfg, c, w, h); count == 2 -> drawList(cfg, c, w, h); else -> drawCountdown(cfg, c, w, h) }
        return bmp
    }

    // ---------- used by the app ----------
    /** A smaller picture for the preview screen, drawn by the same code as the real wallpaper. Returns the file path. */
    fun preview(ctx: Context, json: String): String {
        val cfg = JSONObject(json)
        val s = screen(ctx)
        val w = 540; val h = (540f * s.y / s.x).toInt()
        val bmp = render(ctx, cfg, w, h)
        ctx.cacheDir.listFiles { f -> f.name.startsWith("countdown-preview-") }?.forEach { it.delete() }
        val out = File(ctx.cacheDir, "countdown-preview-${System.currentTimeMillis()}.png")
        FileOutputStream(out).use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        bmp.recycle()
        return out.path
    }

    /** Copies a picked photo into the app's own storage (scaled down, turned the right way up), so it stays available. */
    fun importImage(ctx: Context, uriStr: String): String {
        val uri = Uri.parse(uriStr)
        val r = ctx.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        (r.openInputStream(uri) ?: throw IOException("Could not open the photo.")).use { BitmapFactory.decodeStream(it, null, bounds) }
        var sample = 1
        while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 2600) sample *= 2
        var bmp = (r.openInputStream(uri) ?: throw IOException("Could not open the photo.")).use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) }
            ?: throw IOException("This file is not a photo.")
        val turn = try {
            r.openInputStream(uri)?.use { ins ->
                when (ExifInterface(ins).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
                    ExifInterface.ORIENTATION_ROTATE_90 -> 90; ExifInterface.ORIENTATION_ROTATE_180 -> 180; ExifInterface.ORIENTATION_ROTATE_270 -> 270; else -> 0
                }
            } ?: 0
        } catch (_: Exception) { 0 }
        if (turn != 0) bmp = Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, Matrix().apply { postRotate(turn.toFloat()) }, true)
        val out = File(ctx.filesDir, "countdown-bg-${System.currentTimeMillis()}.jpg")
        FileOutputStream(out).use { bmp.compress(Bitmap.CompressFormat.JPEG, 92, it) }
        bmp.recycle()
        ctx.filesDir.listFiles { f -> f.name.startsWith("countdown-bg-") && f.path != out.path }?.forEach { it.delete() }
        return out.path
    }
}
