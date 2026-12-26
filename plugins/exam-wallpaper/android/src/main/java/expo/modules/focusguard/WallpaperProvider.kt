package expo.modules.focusguard

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.net.Uri
import android.os.Binder
import android.os.Bundle
import org.json.JSONObject
import java.io.File

/** Core asks this to set, refresh or clear the countdown wallpaper. */
class WallpaperProvider : ContentProvider() {
    override fun call(method: String, arg: String?, extras: Bundle?): Bundle {
        val c = context!!
        val names = c.packageManager.getPackagesForUid(Binder.getCallingUid()) ?: emptyArray()
        if (names.none { it == Bridge.CORE } || !Bridge.trusted(c, Bridge.CORE)) throw SecurityException("Only FocusFlow may call this")
        val token = Binder.clearCallingIdentity()
        return try {
            val error = when (method) {
                "set" -> CountdownWallpaper.set(c, localImage(arg ?: "{}"))
                "refresh" -> CountdownWallpaper.refresh(c, localImage(arg ?: "{}"))
                "clear" -> { CountdownWallpaper.clear(c); "" }
                else -> "Unknown request."
            }
            Bundle().apply { putString("error", error) }
        } catch (e: Exception) {
            Bundle().apply { putString("error", e.message ?: "The wallpaper could not be set.") }
        } finally { Binder.restoreCallingIdentity(token) }
    }

    /** Core's photo is private to Core, so keep a copy here for the nightly redraw. The name changes when the photo does. */
    private fun localImage(json: String): String {
        val cfg = JSONObject(json)
        val from = cfg.optString("image")
        if (cfg.optString("bg") != "photo" || from.isEmpty()) return json
        val c = context!!
        val copy = File(c.filesDir, File(from).name)
        if (!copy.exists()) {
            val part = File(c.filesDir, "incoming.part")
            c.contentResolver.openInputStream(Uri.parse("content://${Bridge.AUTHORITY}/${Bridge.IMAGE_PATH}"))!!.use { i -> part.outputStream().use { i.copyTo(it) } }
            c.filesDir.listFiles { f -> f.name.startsWith("countdown-bg-") }?.forEach { it.delete() }
            part.renameTo(copy)
        }
        return cfg.put("image", copy.path).toString()
    }

    override fun onCreate() = true
    override fun query(u: Uri, p: Array<out String>?, s: String?, a: Array<out String>?, o: String?): Cursor? = null
    override fun getType(u: Uri): String? = null
    override fun insert(u: Uri, v: ContentValues?): Uri? = null
    override fun delete(u: Uri, s: String?, a: Array<out String>?) = 0
    override fun update(u: Uri, v: ContentValues?, s: String?, a: Array<out String>?) = 0
}
