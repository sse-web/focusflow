package expo.modules.focusguard

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FocusGuardModule : Module() {
    private val ctx: Context
        get() = appContext.reactContext?.applicationContext ?: throw IllegalStateException("React context not available")

    private fun open(action: String) {
        ctx.startActivity(Intent(action, Uri.parse("package:${ctx.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    override fun definition() = ModuleDefinition {
        Name("FocusGuard")

        Function("hasUsageAccess") { Guard.usageGranted(ctx) }
        Function("hasOverlayPermission") { Settings.canDrawOverlays(ctx) }
        Function("openUsageAccessSettings") { open(Settings.ACTION_USAGE_ACCESS_SETTINGS) }
        Function("openOverlaySettings") { open(Settings.ACTION_MANAGE_OVERLAY_PERMISSION) }

        // The JavaScript side sends its rules as JSON. The service reads them on its own.
        Function("setConfig") { json: String -> Guard.saveConfig(ctx, json); Guard.ensureRunning(ctx) }
        Function("start") { Guard.ensureRunning(ctx) }
        Function("getBlockCounts") { Guard.blockCountsJson(ctx) }

        AsyncFunction("listApps") {
            val pm = ctx.packageManager
            pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
                .map { mapOf("packageName" to it.activityInfo.packageName, "label" to it.loadLabel(pm).toString()) }
                .distinctBy { it["packageName"] }
                .filter { it["packageName"] != ctx.packageName }
                .sortedBy { it["label"]!!.lowercase() }
        }
    }
}
