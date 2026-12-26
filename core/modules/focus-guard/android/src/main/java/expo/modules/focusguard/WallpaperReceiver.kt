package expo.modules.focusguard

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** The midnight alarm that redraws the countdown. BootReceiver sets it again after a restart or update. */
class WallpaperReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val pending = goAsync()
        Thread {
            try { CountdownWallpaper.applyIfNeeded(ctx.applicationContext, false) } catch (_: Throwable) { /* try again at the next alarm */ }
            finally { CountdownWallpaper.schedule(ctx.applicationContext); pending.finish() }
        }.start()
    }

    companion object { const val ACTION = "sse.world.focusflow.WALLPAPER_REFRESH" }
}
