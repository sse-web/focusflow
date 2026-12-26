package expo.modules.focusguard

import android.content.Context
import android.content.pm.PackageManager

/** The contract between Core and its plugins. others/tests checks these names against the manifests and the app. */
object Bridge {
    const val CORE = "sse.world.focusflow"
    const val SHIELD = "sse.world.focusflow.plugin.shield"
    const val REELS = "sse.world.focusflow.plugin.reels"
    const val WALLPAPER = "sse.world.focusflow.plugin.wallpaper"
    const val PERMISSION = "sse.world.focusflow.permission.PLUGIN_BRIDGE"
    const val AUTHORITY = "sse.world.focusflow.bridge"
    const val IMAGE_PATH = "wallpaper-image"

    /** True only when the other package is signed with the same key as this app. */
    fun trusted(c: Context, other: String): Boolean =
        c.packageManager.checkSignatures(c.packageName, other) == PackageManager.SIGNATURE_MATCH
}
