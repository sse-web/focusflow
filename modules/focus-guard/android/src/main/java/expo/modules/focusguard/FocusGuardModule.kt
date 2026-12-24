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

        Function("hasAccessibility") {
            (Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: "").contains("expo.modules.focusguard.WebGuardService")
        }
        Function("openAccessibilitySettings") { ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        Function("hasDndAccess") { Dnd.granted(ctx) }
        Function("openDndSettings") { ctx.startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        Function("setDnd") { on: Boolean -> Dnd.set(ctx, on) }
        Function("updateWidget") { json: String -> FocusWidget.save(ctx, json) }

        // The JavaScript side sends its rules as JSON. The service reads them on its own.
        Function("setConfig") { json: String -> Guard.saveConfig(ctx, json); Guard.ensureRunning(ctx) }
        Function("start") { Guard.ensureRunning(ctx) }
        Function("getAppTimerStates") { AppTimerManager.statesJson(ctx, Guard.parse(Guard.rawConfig(ctx)), System.currentTimeMillis()) }
        Function("getScrollStats") { ScrollCounter.stats(ctx).put("limit", Guard.parse(Guard.rawConfig(ctx)).scrollLimit.dailyLimit).toString() }
        Function("getBlockCounts") { Guard.blockCountsJson(ctx) }
        Function("getBlockEvents") { Guard.blockEventsJson(ctx) }
        Function("grantUnlock") { pkg: String, minutes: Int -> Guard.grantUnlock(ctx, pkg, minutes) }
        Function("launchApp") { pkg: String ->
            ctx.packageManager.getLaunchIntentForPackage(pkg)?.let { ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }

        // ---------- exam countdown wallpaper ----------
        AsyncFunction("importImage") { uri: String -> CountdownWallpaper.importImage(ctx, uri) }
        AsyncFunction("renderCountdownPreview") { json: String -> CountdownWallpaper.preview(ctx, json) }
        AsyncFunction("setCountdownWallpaper") { json: String -> CountdownWallpaper.set(ctx, json) }
        AsyncFunction("refreshCountdownWallpaper") { json: String -> CountdownWallpaper.refresh(ctx, json) }
        Function("clearCountdownWallpaper") { CountdownWallpaper.clear(ctx) }

        // ---------- in-app updates ----------
        Function("updateInfo") { Updater.installedInfo(ctx) }
        AsyncFunction("installedSha") { Updater.installedSha(ctx) }
        Function("canInstallPackages") { Updater.canInstall(ctx) }
        Function("openInstallSettings") { open(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES) }
        Function("isMetered") { Updater.isMetered(ctx) }
        AsyncFunction("prepareUpdate") { plan: String -> Updater.prepare(ctx, plan) }
        Function("updateProgress") { Updater.progressJson() }
        Function("cancelUpdate") { Updater.cancel() }
        Function("installUpdate") { Updater.install(ctx) }
        Function("updateResult") { Updater.resultJson(ctx) }
        Function("clearUpdateFiles") { Updater.clearFiles(ctx) }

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
