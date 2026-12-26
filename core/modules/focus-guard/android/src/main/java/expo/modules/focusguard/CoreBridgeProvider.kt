package expo.modules.focusguard

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.net.Uri
import android.os.Binder
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.os.Process
import java.io.File
import java.io.FileNotFoundException

/**
 * Core's side of the bridge. The manifest permission is signature-level, and every call also checks the caller's signing key.
 */
class CoreBridgeProvider : ContentProvider() {
    private fun checkCaller() {
        val c = context ?: throw SecurityException("No context")
        val uid = Binder.getCallingUid()
        if (uid == Process.myUid()) return
        val names = c.packageManager.getPackagesForUid(uid) ?: emptyArray()
        val allowed = Bridge.allowed(c.packageName)
        if (names.none { it in allowed && Bridge.trusted(c, it) }) throw SecurityException("Not a FocusFlow plugin")
    }

    override fun call(method: String, arg: String?, extras: Bundle?): Bundle {
        checkCaller()
        val c = context!!
        val out = Bundle()
        val guard = GuardService.instance
        when (method) {
            "config" -> {
                out.putString("json", Guard.rawConfig(c))
                out.putString("blocking", guard?.blockingPkg ?: "")
                out.putBoolean("guard", guard != null)
            }
            "blocked" -> out.putBoolean("v", arg != null && guard?.isBlocked(arg) == true)
            "hint" -> if (arg != null) guard?.hint(arg)
            "record" -> if (arg != null) Guard.recordBlock(c, arg, extras?.getString("label") ?: arg)
            "study" -> when (extras?.getString("op")) {
                "yes" -> StudyState.set(arg ?: "", true)
                "no" -> StudyState.set(arg ?: "", false)
                "hold" -> StudyState.hold(arg ?: "")
                "clear" -> StudyState.clear()
            }
            "scrolls" -> if (arg != null) Plugins.saveScrolls(c, arg)
        }
        return out
    }

    /** The one file a plugin may read: the photo chosen for the countdown wallpaper. */
    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor {
        checkCaller()
        if (mode != "r" || uri.lastPathSegment != Bridge.IMAGE_PATH) throw FileNotFoundException()
        val f: File = context!!.filesDir.listFiles { x -> x.name.startsWith("countdown-bg-") }?.maxByOrNull { it.lastModified() }
            ?: throw FileNotFoundException()
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY)
    }

    override fun onCreate() = true
    override fun query(u: Uri, p: Array<out String>?, s: String?, a: Array<out String>?, o: String?): Cursor? = null
    override fun getType(u: Uri): String? = null
    override fun insert(u: Uri, v: ContentValues?): Uri? = null
    override fun delete(u: Uri, s: String?, a: Array<out String>?) = 0
    override fun update(u: Uri, v: ContentValues?, s: String?, a: Array<out String>?) = 0
}
