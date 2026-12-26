package expo.modules.focusguard

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.net.Uri
import android.os.Binder
import android.os.Bundle

/** FocusFlow sends the timer and today's numbers here. */
class WidgetProvider : ContentProvider() {
    override fun call(method: String, arg: String?, extras: Bundle?): Bundle {
        val app = AssetProvider.requireApp(context!!)
        val token = Binder.clearCallingIdentity()
        try { if (method == "update" && arg != null) FocusWidget.save(context!!, arg, app) }
        finally { Binder.restoreCallingIdentity(token) }
        return Bundle()
    }
    override fun onCreate() = true
    override fun query(u: Uri, p: Array<out String>?, s: String?, a: Array<out String>?, o: String?): Cursor? = null
    override fun getType(u: Uri): String? = null
    override fun insert(u: Uri, v: ContentValues?): Uri? = null
    override fun delete(u: Uri, s: String?, a: Array<out String>?) = 0
    override fun update(u: Uri, v: ContentValues?, s: String?, a: Array<out String>?) = 0
}
