package expo.modules.focusguard

import android.content.Context
import android.os.Build
import android.view.WindowManager

/** Lite-edition hooks: zero Accessibility APIs, strings, or window types compiled into the APK. */
object EditionSupport {
    fun hasAccessibility(ctx: Context): Boolean = false

    fun openAccessibilitySettings(ctx: Context) {
        // Not available in Lite edition.
    }

    fun overlayWindowType(accessibility: Boolean): Int =
        if (Build.VERSION.SDK_INT >= 26) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE
}
