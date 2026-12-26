package expo.modules.focusguard

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.res.AssetFileDescriptor
import android.database.Cursor
import android.net.Uri
import android.os.Binder
import java.io.FileNotFoundException

/** Lets FocusFlow read the files packed inside a plugin (languages, sounds). */
class AssetProvider : ContentProvider() {
    override fun openAssetFile(uri: Uri, mode: String): AssetFileDescriptor {
        requireApp(context!!)
        val name = uri.lastPathSegment ?: ""
        if (mode != "r" || !Regex("[A-Za-z0-9_-]+\\.(json|wav)").matches(name)) throw FileNotFoundException()
        return context!!.assets.openFd(name)
    }
    override fun onCreate() = true
    override fun query(u: Uri, p: Array<out String>?, s: String?, a: Array<out String>?, o: String?): Cursor? = null
    override fun getType(u: Uri): String? = null
    override fun insert(u: Uri, v: ContentValues?): Uri? = null
    override fun delete(u: Uri, s: String?, a: Array<out String>?) = 0
    override fun update(u: Uri, v: ContentValues?, s: String?, a: Array<out String>?) = 0

    companion object {
        /** The calling FocusFlow app, or an error for anyone else. */
        fun requireApp(c: Context): String =
            (c.packageManager.getPackagesForUid(Binder.getCallingUid()) ?: emptyArray())
                .firstOrNull { (it == Bridge.CORE_FULL || it == Bridge.CORE_LITE) && Bridge.trusted(c, it) }
                ?: throw SecurityException("Only FocusFlow may call this")
    }
}
