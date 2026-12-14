@file:OptIn(ExperimentalLayoutApi::class)

package sse.focusflow.app.ui

import android.content.Intent
import android.provider.Settings
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import sse.focusflow.app.BuildConfig
import sse.focusflow.app.focus.FocusEngine
import sse.focusflow.app.shield.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun ShieldScreen() {
    val ctx = LocalContext.current
    val cfg by ShieldStore.config.collectAsStateWithLifecycle()
    val st by FocusEngine.state.collectAsStateWithLifecycle()
    var on by remember { mutableStateOf(ShieldEngine.isEnabled(ctx)) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { on = ShieldEngine.isEnabled(ctx) }
    val lockedS = cfg.strict && ShieldEngine.focusActive(st)
    var consent by remember { mutableStateOf(false) }
    var picker by remember { mutableStateOf<String?>(null) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Shield", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)

        Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                if (on) {
                    Text(if (ShieldEngine.focusActive(st)) "🛡 Blocking now" else "🛡 Ready", fontWeight = FontWeight.SemiBold)
                    Text("Apps are blocked while a focus session is active.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
                } else {
                    Text("Blocking is off", fontWeight = FontWeight.SemiBold)
                    Text("Blocking needs permission first. Allow the items below.",
                        color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
                    if (BuildConfig.FULL) Button({ consent = true }) { Text("Turn on blocking") } else LitePermissions()
                }
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Block apps during focus", Modifier.weight(1f))
            Switch(cfg.enabled, { v -> ShieldStore.update { it.copy(enabled = v) } }, enabled = !lockedS)
        }

        Text("Mode", style = MaterialTheme.typography.labelLarge)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(cfg.mode == BlockMode.ALLOW_ONLY, { ShieldStore.update { it.copy(mode = BlockMode.ALLOW_ONLY) } }, { Text("Block everything except allowed") }, enabled = !lockedS)
            FilterChip(cfg.mode == BlockMode.BLOCK_SELECTED, { ShieldStore.update { it.copy(mode = BlockMode.BLOCK_SELECTED) } }, { Text("Block selected apps") }, enabled = !lockedS)
        }

        if (cfg.mode == BlockMode.ALLOW_ONLY) {
            Text("Always allowed: FocusFlow, your home screen, phone, messages, maps and the keyboard.",
                color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
            OutlinedButton({ picker = "allow" }, enabled = !lockedS) { Text("Also allow: ${cfg.allowed.size} app${if (cfg.allowed.size == 1) "" else "s"}") }
        } else {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                PRESETS.forEach { (name, pkgs) ->
                    val sel = cfg.blocked.containsAll(pkgs)
                    FilterChip(sel, { ShieldStore.update { c -> c.copy(blocked = if (sel) c.blocked - pkgs.toSet() else c.blocked + pkgs) } }, { Text(name) }, enabled = !lockedS)
                }
            }
            OutlinedButton({ picker = "block" }, enabled = !lockedS) { Text("Choose more apps (${cfg.blocked.size} blocked)") }
        }

        if (BuildConfig.FULL) {
        HorizontalDivider()
        Text("Short videos", style = MaterialTheme.typography.labelLarge)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Block YouTube Shorts")
                Text("Leaves the rest of YouTube usable. Best effort: YouTube changes its screens, so this may need updates.",
                    color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
            }
            Switch(cfg.blockShorts, { v -> ShieldStore.update { it.copy(blockShorts = v) } })
        }
        if (cfg.blockShorts) Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Also outside focus sessions", Modifier.weight(1f))
            Switch(cfg.shortsAlways, { v -> ShieldStore.update { it.copy(shortsAlways = v) } })
        }
        } else Text("YouTube Shorts blocking is only in the Full build.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
        StrictAndSchedules()
    }

    if (consent) AlertDialog(
        onDismissRequest = { consent = false },
        title = { Text("Allow app blocking") },
        text = {
            Text("FocusFlow uses Android's Accessibility service to see which app is open during a focus session, so it can show a block screen over distracting apps and detect YouTube Shorts.\n\n" +
                "It does not read your messages, passwords or other content, and nothing is stored or sent anywhere.\n\nOn the next screen, choose “FocusFlow Shield” and turn it on.")
        },
        confirmButton = { TextButton({ consent = false; ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }) { Text("Continue") } },
        dismissButton = { TextButton({ consent = false }) { Text("Not now") } }
    )

    picker?.let { which ->
        AppPicker(
            title = if (which == "allow") "Apps allowed during focus" else "Apps to block",
            initial = if (which == "allow") cfg.allowed else cfg.blocked,
            onDismiss = { picker = null },
            onDone = { sel -> ShieldStore.update { if (which == "allow") it.copy(allowed = sel) else it.copy(blocked = sel) }; picker = null }
        )
    }
}

@Composable
fun AppPicker(title: String, initial: Set<String>, onDone: (Set<String>) -> Unit, onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    var apps by remember { mutableStateOf<List<Pair<String, String>>?>(null) }
    val sel = remember { mutableStateListOf<String>().apply { addAll(initial) } }
    LaunchedEffect(Unit) {
        apps = withContext(Dispatchers.Default) {
            val pm = ctx.packageManager
            pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
                .map { it.activityInfo.packageName to it.loadLabel(pm).toString() }
                .distinctBy { it.first }.filter { it.first != ctx.packageName }
                .sortedBy { it.second.lowercase() }
        }
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            val list = apps
            if (list == null) CircularProgressIndicator()
            else LazyColumn(Modifier.heightIn(max = 420.dp)) {
                items(list, key = { it.first }) { (pkg, label) ->
                    val toggle = { if (pkg in sel) sel.remove(pkg) else sel.add(pkg); Unit }
                    Row(Modifier.fillMaxWidth().clickable { toggle() }, verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(pkg in sel, { toggle() })
                        Text(label)
                    }
                }
            }
        },
        confirmButton = { TextButton({ onDone(sel.toSet()) }) { Text("Save") } },
        dismissButton = { TextButton(onDismiss) { Text("Cancel") } }
    )
}
