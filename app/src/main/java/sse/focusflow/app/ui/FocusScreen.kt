package sse.focusflow.app.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import sse.focusflow.app.TaskViewModel
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import sse.focusflow.app.focus.*
import sse.focusflow.app.shield.ShieldEngine
import sse.focusflow.app.shield.ShieldStore

@Composable
fun FocusScreen(vm: TaskViewModel, onSetupShield: () -> Unit) {
    val ctx = LocalContext.current
    val st by FocusEngine.state.collectAsStateWithLifecycle()
    val view = LocalView.current
    DisposableEffect(st.running) { view.keepScreenOn = st.running; onDispose { view.keepScreenOn = false } }
    val fMin by FocusEngine.focusMin.collectAsStateWithLifecycle()
    val bMin by FocusEngine.breakMin.collectAsStateWithLifecycle()
    val msg by FocusEngine.message.collectAsStateWithLifecycle()
    val activeId by vm.activeTaskId.collectAsStateWithLifecycle()
    val all by vm.all.collectAsStateWithLifecycle()
    val active = all.firstOrNull { it.task.id == activeId }
    val choices = all.filter { !it.task.isCompleted || it.task.id == activeId }
    var menu by remember { mutableStateOf(false) }
    var shieldOn by remember { mutableStateOf(ShieldEngine.isEnabled(ctx)) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { shieldOn = ShieldEngine.isEnabled(ctx) }
    val shieldCfg by ShieldStore.config.collectAsStateWithLifecycle()
    val locked = shieldCfg.strict && ShieldEngine.focusActive(st)
    val track = MaterialTheme.colorScheme.surfaceVariant
    val arc = MaterialTheme.colorScheme.primary

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Focus", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold, modifier = Modifier.align(Alignment.Start))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(st.mode == Mode.FOCUS, { if (!st.running) FocusEngine.reset(Mode.FOCUS) }, { Text("Focus") })
            FilterChip(st.mode == Mode.BREAK, { if (!st.running) FocusEngine.reset(Mode.BREAK) }, { Text("Break") })
        }
        if (!shieldOn) Card(Modifier.fillMaxWidth()) {
            Row(Modifier.padding(start = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("App blocking is off", Modifier.weight(1f))
                TextButton(onSetupShield) { Text("Set up") }
            }
        }
        Box {
            OutlinedButton({ menu = true }) { Text(active?.task?.title ?: "No task (free focus)", maxLines = 1) }
            DropdownMenu(menu, { menu = false }) {
                DropdownMenuItem({ Text("No task (free focus)") }, { vm.activeTaskId.value = null; menu = false })
                choices.forEach { c -> DropdownMenuItem({ Text(c.task.title) }, { vm.activeTaskId.value = c.task.id; menu = false }) }
            }
        }
        if (active != null) {
            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(active.task.title, fontWeight = FontWeight.SemiBold)
                        Text(
                            "${active.task.subjectTag} · ${active.task.loggedMinutes}m" +
                                (active.task.estimatedMinutes?.let { " / ${it}m" } ?: "") +
                                " · 🍅 ${active.task.completedPomodoros}",
                            fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        if (active.task.isCompleted) Text("Completed. This session still counts.", fontSize = 12.sp, color = MaterialTheme.colorScheme.primary)
                    }
                    if (!active.task.isCompleted) Button({ vm.toggleDone(active) }) { Text("✓ Complete") }
                }
            }
        }
        if (locked) Text("🔒 Strict mode: locked until the session ends", color = MaterialTheme.colorScheme.primary)
        Box(Modifier.size(260.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxSize()) {
                val sw = 14.dp.toPx()
                val tl = Offset(sw / 2, sw / 2)
                val sz = Size(size.width - sw, size.height - sw)
                drawArc(track, -90f, 360f, false, tl, sz, style = Stroke(sw))
                drawArc(arc, -90f, 360f * st.leftSec / st.totalSec.coerceAtLeast(1), false, tl, sz, style = Stroke(sw, cap = StrokeCap.Round))
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("%02d:%02d".format(st.leftSec / 60, st.leftSec % 60), fontSize = 54.sp, fontWeight = FontWeight.Bold)
                Text(if (st.mode == Mode.FOCUS) "Focus session" else "Break", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            Button({ FocusService.send(ctx, if (st.running) FocusService.ACTION_PAUSE else FocusService.ACTION_RESUME) }, Modifier.widthIn(min = 120.dp), enabled = !(locked && st.running)) {
                Text(if (st.running) "Pause" else if (st.leftSec < st.totalSec) "Resume" else "Start")
            }
            OutlinedButton({ FocusService.send(ctx, FocusService.ACTION_RESET) }, enabled = !locked) { Text("Reset") }
            if (st.mode == Mode.FOCUS) OutlinedButton({ FocusService.send(ctx, FocusService.ACTION_FINISH) }, enabled = !locked) { Text("Finish & log") }
            else OutlinedButton({ FocusService.send(ctx, FocusService.ACTION_SKIP) }) { Text("Skip break") }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(15, 25, 50).forEach { m -> FilterChip(fMin == m, { FocusEngine.setDurations(f = m) }, { Text("${m}m focus") }, enabled = !st.running) }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(5, 10).forEach { m -> FilterChip(bMin == m, { FocusEngine.setDurations(b = m) }, { Text("${m}m break") }, enabled = !st.running) }
        }
        msg?.let {
            Card(Modifier.fillMaxWidth()) {
                Row(Modifier.padding(start = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(it, Modifier.weight(1f))
                    TextButton({ FocusEngine.message.value = null }) { Text("OK") }
                }
            }
        }
    }
}
