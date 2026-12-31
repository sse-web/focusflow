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
        Function("isDeviceAdmin") { FocusDeviceAdminReceiver.isActive(ctx) }
        Function("requestDeviceAdmin") { FocusDeviceAdminReceiver.request(ctx) }
        Function("removeDeviceAdmin") { FocusDeviceAdminReceiver.remove(ctx) }

        Function("hasDndAccess") { Dnd.granted(ctx) }
        Function("openDndSettings") { ctx.startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        Function("setDnd") { on: Boolean -> Dnd.set(ctx, on) }
        Function("updateWidget") { json: String -> FocusWidget.save(ctx, json) }
        Function("pinWidget") { FocusWidget.pin(ctx) }

        // The JavaScript side sends its rules as JSON. The service reads them on its own.
        Function("setConfig") { json: String -> Guard.saveConfig(ctx, json); Guard.ensureRunning(ctx) }
        Function("start") { Guard.ensureRunning(ctx) }
        Function("getAppTimerStates") { AppTimerManager.statesJson(ctx, Guard.parse(Guard.rawConfig(ctx)), System.currentTimeMillis()) }
        Function("getScrollStats") { Plugins.scrollStats(ctx) }
        Function("getBlockCounts") { Guard.blockCountsJson(ctx) }
        Function("getBlockEvents") { Guard.blockEventsJson(ctx) }
        Function("grantUnlock") { pkg: String, minutes: Int -> Guard.grantUnlock(ctx, pkg, minutes) }
        Function("launchApp") { pkg: String ->
            ctx.packageManager.getLaunchIntentForPackage(pkg)?.let { ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }

        // ---------- exam countdown wallpaper ----------
        AsyncFunction("importImage") { uri: String -> CountdownRenderer.importImage(ctx, uri) }
        AsyncFunction("renderCountdownPreview") { json: String -> CountdownRenderer.preview(ctx, json) }
        AsyncFunction("setCountdownWallpaper") { json: String -> CountdownWallpaper.set(ctx, json) }
        AsyncFunction("refreshCountdownWallpaper") { json: String -> CountdownWallpaper.refresh(ctx, json) }
        Function("clearCountdownWallpaper") { CountdownWallpaper.clear(ctx) }

        // ---------- weekly report picture ----------
        AsyncFunction("shareReport") { json: String -> ReportCardRenderer.share(ctx, json) }

        // ---------- phone use, grayscale, export ----------
        Function("pickups") { Tools.pickups(ctx) }
        Function("canGrayscale") { Tools.canGrayscale(ctx) }
        Function("setGrayscale") { on: Boolean -> Tools.setGrayscale(ctx, on) }
        Function("packageName") { ctx.packageName }
        AsyncFunction("shareFile") { name: String, content: String, mime: String -> Tools.shareFile(ctx, name, content, mime) }

        // ---------- downloads kept inside the app ----------
        AsyncFunction("downloadFile") { json: String -> Downloads.download(ctx, json) }
        Function("readLanguage") { code: String -> Downloads.language(ctx, code) }
        Function("soundFile") { name: String -> Downloads.sound(ctx, name) }
        Function("installedDownloads") { Downloads.installed(ctx) }
        Function("removeDownloads") { kind: String -> Downloads.remove(ctx, kind) }

        // ---------- companion plugins ----------
        Function("getPlugins") { Plugins.statusJson(ctx) }
        AsyncFunction("installPlugin") { json: String -> Updater.installPlugin(ctx, json) }
        Function("openPlugin") { pkg: String -> Plugins.open(ctx, pkg) }
        Function("uninstallPlugin") { pkg: String -> Plugins.uninstall(ctx, pkg) }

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

        // One app's launcher icon as a small PNG. Asked for row by row, so long lists open at once.
        AsyncFunction("appIcon") { pkg: String ->
            try {
                val icon = ctx.packageManager.getApplicationIcon(pkg)
                val bmp = android.graphics.Bitmap.createBitmap(96, 96, android.graphics.Bitmap.Config.ARGB_8888)
                icon.setBounds(0, 0, 96, 96)
                icon.draw(android.graphics.Canvas(bmp))
                val out = java.io.ByteArrayOutputStream()
                bmp.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, out)
                bmp.recycle()
                "data:image/png;base64," + android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP)
            } catch (_: Exception) { "" }
        }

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
