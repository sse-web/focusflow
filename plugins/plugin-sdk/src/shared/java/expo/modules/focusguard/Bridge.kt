package expo.modules.focusguard

import android.content.Context
import android.content.pm.PackageManager

/** The contract between Core and its plugins. tests/ checks these names against the manifests and the app. */
object Bridge {
    const val CORE_FULL = "sse.world.focusflow.full"
    const val CORE_LITE = "sse.world.focusflow.lite"
    const val SHIELD = "sse.world.focusflow.plugin.shield"
    const val REELS = "sse.world.focusflow.plugin.reels"
    /** The companion apps, which need Accessibility or notification access. Only the Full app may install or talk to them. */
    const val QUIET = "sse.world.focusflow.plugin.quiet"
    val ALL = listOf(SHIELD, REELS, QUIET)
    const val PERMISSION = "sse.world.focusflow.permission.PLUGIN_BRIDGE"

    fun authority(app: String) = "$app.bridge"
    fun allowed(app: String): List<String> = if (app == CORE_FULL) ALL else emptyList()

    /** True only when the other package is signed with the same key as this app. */
    fun trusted(c: Context, other: String): Boolean =
        c.packageManager.checkSignatures(c.packageName, other) == PackageManager.SIGNATURE_MATCH
}
