package sse.focusflow.app.shield

import android.content.Context

/** Full build: blocking runs inside the Accessibility service, nothing to start. */
object Blocker {
    @Suppress("UNUSED_PARAMETER")
    fun ensureRunning(c: Context) {}
}
