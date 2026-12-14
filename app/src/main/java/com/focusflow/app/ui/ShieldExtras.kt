@file:OptIn(ExperimentalLayoutApi::class)

package com.focusflow.app.ui

import android.app.TimePickerDialog
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.focusflow.app.focus.FocusEngine
import com.focusflow.app.shield.*

private val DAYS = listOf("Mo", "Tu", "We", "Th", "Fr", "Sa", "Su")
private fun hm(m: Int) = "%02d:%02d".format(m / 60, m % 60)
private fun dayLabel(d: Set<Int>) = when (d) {
    (1..7).toSet() -> "Every day"
    (1..5).toSet() -> "Weekdays"
    setOf(6, 7) -> "Weekends"
    else -> d.sorted().joinToString(" ") { DAYS[it - 1] }
}

@Composable
fun StrictAndSchedules() {
    val cfg by ShieldStore.config.collectAsStateWithLifecycle()
    val st by FocusEngine.state.collectAsStateWithLifecycle()
    val locked = cfg.strict && ShieldEngine.focusActive(st)
    var editing by remember { mutableStateOf<Schedule?>(null) }
    var adding by remember { mutableStateOf(false) }
    val sub = MaterialTheme.colorScheme.onSurfaceVariant

    HorizontalDivider()
    Text("Strict mode", style = MaterialTheme.typography.labelLarge)
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text("Lock focus sessions")
            Text("While a session is active you can’t pause, stop or finish early, and Settings is blocked so blocking can’t be switched off. Restarting the phone still ends the session.",
                color = sub, fontSize = 12.sp)
        }
        Switch(cfg.strict, { v -> ShieldStore.update { it.copy(strict = v) } }, enabled = !locked)
    }

    HorizontalDivider()
    Text("Schedules", style = MaterialTheme.typography.labelLarge)
    Text("Automatically blocks your selected apps at set times, even without a timer.", color = sub, fontSize = 12.sp)
    cfg.schedules.forEach { s ->
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(s.name)
                Text("${dayLabel(s.days)} · ${hm(s.startMin)}–${hm(s.endMin)}", color = sub, fontSize = 12.sp)
            }
            Switch(s.enabled, { v -> ShieldStore.update { c -> c.copy(schedules = c.schedules.map { if (it.id == s.id) it.copy(enabled = v) else it }) } })
            IconButton({ editing = s }) { Icon(Icons.Default.Edit, "Edit schedule") }
            IconButton({ ShieldStore.update { c -> c.copy(schedules = c.schedules.filter { it.id != s.id }) } }) { Icon(Icons.Default.Delete, "Delete schedule") }
        }
    }
    OutlinedButton({ adding = true }) { Text("Add schedule") }

    if (adding || editing != null) ScheduleDialog(editing, { adding = false; editing = null }) { saved ->
        ShieldStore.update { c ->
            c.copy(schedules = if (c.schedules.any { it.id == saved.id }) c.schedules.map { if (it.id == saved.id) saved else it } else c.schedules + saved)
        }
        adding = false; editing = null
    }
}

@Composable
fun ScheduleDialog(init: Schedule?, onDismiss: () -> Unit, onSave: (Schedule) -> Unit) {
    val ctx = LocalContext.current
    var name by remember { mutableStateOf(init?.name ?: "Work hours") }
    var days by remember { mutableStateOf(init?.days ?: setOf(1, 2, 3, 4, 5)) }
    var start by remember { mutableStateOf(init?.startMin ?: 540) }
    var end by remember { mutableStateOf(init?.endMin ?: 1020) }
    fun pick(cur: Int, set: (Int) -> Unit) { TimePickerDialog(ctx, { _, h, m -> set(h * 60 + m) }, cur / 60, cur % 60, true).show() }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (init == null) "New schedule" else "Edit schedule") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text("Name") }, singleLine = true)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    DAYS.forEachIndexed { i, n ->
                        val d = i + 1
                        FilterChip(d in days, { days = if (d in days) days - d else days + d }, { Text(n) })
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton({ pick(start) { start = it } }) { Text("From ${hm(start)}") }
                    OutlinedButton({ pick(end) { end = it } }) { Text("To ${hm(end)}") }
                }
            }
        },
        confirmButton = {
            TextButton({
                val base = init ?: Schedule(name = "", days = days, startMin = start, endMin = end)
                onSave(base.copy(name = name.ifBlank { "Schedule" }, days = days, startMin = start, endMin = end))
            }, enabled = days.isNotEmpty()) { Text("Save") }
        },
        dismissButton = { TextButton(onDismiss) { Text("Cancel") } }
    )
}
