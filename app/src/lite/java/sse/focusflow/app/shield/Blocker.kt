package sse.focusflow.app.shield

import android.content.Context
import android.content.Intent

/** Lite build: starts the usage-access based guard when permissions are granted. */
object Blocker {
    fun ensureRunning(c: Context) {
        if (ShieldStore.config.value.enabled && ShieldEngine.isEnabled(c))
            runCatching { c.startForegroundService(Intent(c, LiteGuardService::class.java)) }
    }
}
