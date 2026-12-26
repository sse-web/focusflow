package expo.modules.focusguard

import android.content.Context
import android.content.pm.PackageManager

/** The contract between Core and its plugins. others/tests checks these names against the manifests and the app. */
object Bridge {
    const val CORE_FULL = "sse.world.focusflow.full"
    const val CORE_LITE = "sse.world.focusflow.lite"
    const val SHIELD = "sse.world.focusflow.plugin.shield"
    const val REELS = "sse.world.focusflow.plugin.reels"
    const val WALLPAPER = "sse.world.focusflow.plugin.wallpaper"
    const val TIMELOCK = "sse.world.focusflow.plugin.timelock"
    const val WIDGET = "sse.world.focusflow.plugin.widget"
    const val LANGUAGE = "sse.world.focusflow.plugin.language"
    const val SOUNDS = "sse.world.focusflow.plugin.sounds"
    /** These use Accessibility, so only the Full app may install or talk to them. */
    val FULL_ONLY = listOf(SHIELD, REELS)
    val ALL = listOf(SHIELD, REELS, WALLPAPER, TIMELOCK, WIDGET, LANGUAGE, SOUNDS)
    const val PERMISSION = "sse.world.focusflow.permission.PLUGIN_BRIDGE"
    const val IMAGE_PATH = "wallpaper-image"

    fun authority(app: String) = "$app.bridge"
    fun allowed(app: String): List<String> = if (app == CORE_FULL) ALL else ALL - FULL_ONLY.toSet()

    /** True only when the other package is signed with the same key as this app. */
    fun trusted(c: Context, other: String): Boolean =
        c.packageManager.checkSignatures(c.packageName, other) == PackageManager.SIGNATURE_MATCH
}
