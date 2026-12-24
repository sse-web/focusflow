package expo.modules.focusguard

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Redraws the countdown wallpaper after midnight, then sets the next alarm. */
class WallpaperReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val pending = goAsync()
        Thread {
            try { CountdownWallpaper.applyIfNeeded(ctx.applicationContext, false) } catch (_: Throwable) { /* try again at the next alarm */ }
            finally { CountdownWallpaper.schedule(ctx.applicationContext); pending.finish() }
        }.start()
    }

    companion object { const val ACTION = "expo.modules.focusguard.WALLPAPER_REFRESH" }
}
