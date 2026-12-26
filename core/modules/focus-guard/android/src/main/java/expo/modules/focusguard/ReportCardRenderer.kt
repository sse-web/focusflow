package expo.modules.focusguard

import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/** Its own class, so it can't clash with another library's FileProvider in the merged manifest. */
class ReportFileProvider : FileProvider()

/** Draws the weekly report as a 1080x1350 picture and opens the share sheet. All words arrive ready from the app. */
object ReportCardRenderer {
    private const val W = 1080
    private const val H = 1350
    private const val PAD = 72f

    private fun paint(size: Float, color: Int, bold: Boolean = false, align: Paint.Align = Paint.Align.LEFT) =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = size; this.color = color; textAlign = align
            typeface = Typeface.create(Typeface.DEFAULT, if (bold) Typeface.BOLD else Typeface.NORMAL)
        }

    private fun fill(color: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }

    private fun fit(s: String, p: Paint, width: Float): String {
        val n = p.breakText(s, true, width, null)
        return if (n >= s.length) s else s.take(maxOf(1, n - 1)) + "…"
    }

    private fun draw(o: JSONObject): Bitmap {
        val colors = o.getJSONObject("colors")
        fun color(k: String) = Color.parseColor(colors.getString(k))
        val text = color("text"); val muted = color("muted"); val primary = color("primary"); val card = color("card")
        val bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        c.drawColor(color("bg"))
        c.drawText(o.getString("title"), PAD, 100f, paint(52f, text, true))
        c.drawText(o.getString("range"), PAD, 148f, paint(32f, muted))

        c.drawRoundRect(RectF(PAD, 184f, W - PAD, 396f), 36f, 36f, fill(card))
        c.drawText(o.getString("totalLabel"), PAD + 40f, 236f, paint(26f, muted, true))
        c.drawText(o.getString("total"), PAD + 40f, 330f, paint(92f, primary, true))
        c.drawText(fit(o.getString("delta"), paint(30f, muted), W - 2 * PAD - 80f), PAD + 40f, 376f, paint(30f, muted))

        // seven days
        c.drawRoundRect(RectF(PAD, 420f, W - PAD, 720f), 36f, 36f, fill(card))
        val days = o.getJSONArray("days")
        val slot = (W - 2 * PAD - 60f) / maxOf(1, days.length())
        for (i in 0 until days.length()) {
            val d = days.getJSONObject(i)
            val cx = PAD + 30f + slot * i + slot / 2f
            val bar = (d.getDouble("frac").toFloat() * 190f).coerceAtLeast(6f)
            c.drawRoundRect(RectF(cx - 32f, 655f - bar, cx + 32f, 655f), 12f, 12f, fill(primary))
            c.drawText(d.getString("label"), cx, 700f, paint(26f, muted, false, Paint.Align.CENTER))
        }

        // four numbers
        val stats = o.getJSONArray("stats")
        val tile = (W - 2 * PAD - 60f) / 4f
        for (i in 0 until minOf(4, stats.length())) {
            val s = stats.getJSONObject(i)
            val x = PAD + i * (tile + 20f)
            c.drawRoundRect(RectF(x, 744f, x + tile, 900f), 28f, 28f, fill(card))
            c.drawText(s.getString("value"), x + tile / 2f, 822f, paint(54f, text, true, Paint.Align.CENTER))
            val label = paint(24f, muted, false, Paint.Align.CENTER)
            c.drawText(fit(s.getString("label"), label, tile - 16f), x + tile / 2f, 870f, label)
        }

        val subjects = o.getJSONArray("subjects")
        if (subjects.length() > 0) c.drawText(o.getString("subjectsTitle"), PAD, 964f, paint(30f, muted, true))
        for (i in 0 until minOf(4, subjects.length())) {
            val s = subjects.getJSONObject(i)
            val y = 1018f + i * 70f
            val name = paint(32f, text, true)
            c.drawText(fit(s.getString("name"), name, 600f), PAD, y, name)
            c.drawText(s.getString("time"), W - PAD, y, paint(30f, muted, false, Paint.Align.RIGHT))
            c.drawRoundRect(RectF(PAD, y + 14f, W - PAD, y + 28f), 7f, 7f, fill(card))
            val right = PAD + (W - 2 * PAD) * s.getDouble("frac").toFloat().coerceIn(0.02f, 1f)
            val bar = try { Color.parseColor(s.getString("color")) } catch (_: Exception) { primary }
            c.drawRoundRect(RectF(PAD, y + 14f, right, y + 28f), 7f, 7f, fill(bar))
        }
        c.drawText("FocusFlow", W / 2f, H - 40f, paint(30f, muted, true, Paint.Align.CENTER))
        return bmp
    }

    fun share(ctx: Context, json: String): Boolean {
        val dir = File(ctx.cacheDir, "report").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() }
        val file = File(dir, "focusflow-week-${System.currentTimeMillis()}.png")
        val bmp = draw(JSONObject(json))
        FileOutputStream(file).use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        bmp.recycle()
        val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.report", file)
        val send = Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        send.clipData = ClipData.newRawUri("", uri)
        ctx.startActivity(Intent.createChooser(send, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION))
        return true
    }
}
