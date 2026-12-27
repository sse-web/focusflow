package expo.modules.focusguard

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import android.provider.Settings
import androidx.core.content.FileProvider
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Calendar

/** Small helpers for the phone-use, grayscale and export plugins. */
object Tools {
    /** Today's unlocks, their hours, and minutes per app. "" without Usage access. */
    fun pickups(c: Context): String {
        if (!Guard.usageGranted(c)) return ""
        val start = Calendar.getInstance().apply { set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }.timeInMillis
        val now = System.currentTimeMillis()
        val events = (c.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager).queryEvents(start, now)
        val e = UsageEvents.Event()
        val hours = IntArray(24)
        var pickups = 0
        val since = HashMap<String, Long>()
        val total = HashMap<String, Long>()
        val cal = Calendar.getInstance()
        @Suppress("DEPRECATION")
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            when (e.eventType) {
                18 /* KEYGUARD_HIDDEN, Android 9 and later */ -> { pickups++; cal.timeInMillis = e.timeStamp; hours[cal.get(Calendar.HOUR_OF_DAY)]++ }
                UsageEvents.Event.MOVE_TO_FOREGROUND -> since[e.packageName] = e.timeStamp
                UsageEvents.Event.MOVE_TO_BACKGROUND -> since.remove(e.packageName)?.let { total[e.packageName] = (total[e.packageName] ?: 0L) + (e.timeStamp - it) }
            }
        }
        val pm = c.packageManager
        val apps = JSONArray()
        total.entries.filter { it.key != c.packageName && pm.getLaunchIntentForPackage(it.key) != null }.sortedByDescending { it.value }.take(10).forEach {
            val name = try { pm.getApplicationLabel(pm.getApplicationInfo(it.key, 0)).toString() } catch (_: Exception) { it.key }
            apps.put(JSONObject().put("pkg", it.key).put("name", name).put("minutes", it.value / 60000))
        }
        return JSONObject().put("pickups", pickups).put("byHour", JSONArray(hours.toList())).put("apps", apps).toString()
    }

    /** Only possible after the user grants WRITE_SECURE_SETTINGS from a computer. */
    fun canGrayscale(c: Context) = c.checkSelfPermission("android.permission.WRITE_SECURE_SETTINGS") == PackageManager.PERMISSION_GRANTED

    fun setGrayscale(c: Context, on: Boolean) {
        if (!canGrayscale(c)) return
        val prefs = c.getSharedPreferences("focusflow_gray", Context.MODE_PRIVATE)
        // Only undo what this app switched on, so someone's own colour correction is left alone.
        if (!on && !prefs.getBoolean("ours", false)) return
        if (on && Settings.Secure.getInt(c.contentResolver, "accessibility_display_daltonizer_enabled", 0) == 1) return
        if (on) Settings.Secure.putInt(c.contentResolver, "accessibility_display_daltonizer", 0)
        Settings.Secure.putInt(c.contentResolver, "accessibility_display_daltonizer_enabled", if (on) 1 else 0)
        prefs.edit().putBoolean("ours", on).apply()
    }

    private fun pdf(file: File, text: String) {
        val doc = PdfDocument()
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 11f }
        text.split("\n").chunked(52).forEachIndexed { i, lines ->
            val page = doc.startPage(PdfDocument.PageInfo.Builder(595, 842, i + 1).create())
            lines.forEachIndexed { n, line -> page.canvas.drawText(line.take(100), 40f, 50f + n * 15f, paint) }
            doc.finishPage(page)
        }
        file.outputStream().use { doc.writeTo(it) }
        doc.close()
    }

    /** Writes a file into the app's cache and opens the share sheet for it. */
    fun shareFile(c: Context, name: String, content: String, mime: String): Boolean {
        require(Regex("[A-Za-z0-9._-]{1,60}").matches(name) && !name.startsWith(".")) { "Bad file name" }
        val dir = File(c.cacheDir, "report").apply { mkdirs() }
        val file = File(dir, name)
        if (mime == "application/pdf") pdf(file, content) else file.writeText(content)
        val uri = FileProvider.getUriForFile(c, "${c.packageName}.report", file)
        val send = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        send.clipData = ClipData.newRawUri("", uri)
        c.startActivity(Intent.createChooser(send, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION))
        return true
    }
}
