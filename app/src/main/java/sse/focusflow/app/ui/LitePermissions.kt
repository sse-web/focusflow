package sse.focusflow.app.ui

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import sse.focusflow.app.shield.Blocker
import sse.focusflow.app.shield.ShieldEngine

/** Lite build: the two permissions blocking needs, with live status. */
@Composable
fun LitePermissions() {
    val ctx = LocalContext.current
    var usage by remember { mutableStateOf(ShieldEngine.usageGranted(ctx)) }
    var overlay by remember { mutableStateOf(Settings.canDrawOverlays(ctx)) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        usage = ShieldEngine.usageGranted(ctx); overlay = Settings.canDrawOverlays(ctx)
        Blocker.ensureRunning(ctx)
    }
    fun open(i: Intent) = ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        PermRow("Usage access", "Lets FocusFlow see which app is open.", usage) {
            open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:${ctx.packageName}")))
        }
        PermRow("Display over other apps", "Lets FocusFlow show the block screen.", overlay) {
            open(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${ctx.packageName}")))
        }
    }
}

@Composable
private fun PermRow(title: String, why: String, granted: Boolean, onClick: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text("${if (granted) "✅" else "⬜"} $title")
            Text(why, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (!granted) Button(onClick) { Text("Allow") }
    }
}
