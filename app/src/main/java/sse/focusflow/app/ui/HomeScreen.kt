package sse.focusflow.app.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import sse.focusflow.app.TaskViewModel
import sse.focusflow.app.data.*
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

@Composable
fun HomeScreen(vm: TaskViewModel, onFocus: (String) -> Unit, onAccount: () -> Unit, onStart: () -> Unit) {
    val tasks by vm.all.collectAsStateWithLifecycle()
    val sessions by vm.sessions.collectAsStateWithLifecycle()
    val goal by Goal.minutes.collectAsStateWithLifecycle()
    val blocks by BlockStats.counts.collectAsStateWithLifecycle()
    val today = LocalDate.now()
    val min = sessions.filter { it.day() == today }.sumOf { it.minutes }
    val doneToday = tasks.count { t ->
        t.task.isCompleted && t.task.completedAt?.let { Instant.ofEpochMilli(it).atZone(ZoneId.systemDefault()).toLocalDate() == today } == true
    }
    val rank = mapOf("high" to 0, "medium" to 1, "low" to 2)
    val top = tasks.filter { t -> !t.task.isCompleted && t.task.dueDate?.let { it <= today.toString() } == true }
        .sortedWith(compareBy({ rank[it.task.priority] ?: 1 }, { it.task.sortOrder })).take(4)
    val h = LocalTime.now().hour
    val sub = MaterialTheme.colorScheme.onSurfaceVariant

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(if (h < 12) "Good morning 👋" else if (h < 18) "Good afternoon 👋" else "Good evening 👋",
                    Modifier.weight(1f), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                IconButton(onAccount) { Icon(Icons.Default.AccountCircle, "Account") }
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Tile("${min}m", "Focused today", Modifier.weight(1f))
                Tile("🔥 ${streakDays(sessions)}", "Day streak", Modifier.weight(1f))
                Tile("$doneToday", "Tasks done", Modifier.weight(1f))
            }
        }
        item {
            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Daily goal · $min / $goal min", fontWeight = FontWeight.SemiBold)
                    LinearProgressIndicator(progress = { (min.toFloat() / goal).coerceIn(0f, 1f) }, modifier = Modifier.fillMaxWidth())
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(60, 120, 180, 240).forEach { g -> FilterChip(goal == g, { Goal.set(g) }, { Text("${g / 60}h") }) }
                    }
                    val b = blocks[today.toString()] ?: 0
                    if (b > 0) Text("🛡 Distractions blocked today: $b", fontSize = 13.sp, color = sub)
                }
            }
        }
        item { Text("Top tasks for today", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold) }
        if (top.isEmpty()) item {
            Column(Modifier.fillMaxWidth().padding(vertical = 20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(if (doneToday > 0) "🎉" else "🌤", fontSize = 36.sp)
                Text(if (doneToday > 0) "Today is done. Great work." else "Nothing due today. Add a task in the Tasks tab.", color = sub)
            }
        }
        items(top, key = { it.task.id }) { t ->
            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Row(Modifier.padding(start = 4.dp, end = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(false, { vm.toggleDone(t) })
                    Column(Modifier.weight(1f).padding(vertical = 8.dp)) {
                        Text(t.task.title, fontWeight = FontWeight.SemiBold)
                        Text(t.task.subjectTag, color = tagColor(t.task.subjectTag), fontSize = 12.sp)
                    }
                    FilledIconButton({ onFocus(t.task.id) }) { Icon(Icons.Default.PlayArrow, "Focus on task") }
                }
            }
        }
        item { Button(onStart, Modifier.fillMaxWidth()) { Text("Start focusing") } }
    }
}

@Composable
fun Tile(value: String, label: String, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(12.dp)) {
            Text(value, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            Text(label, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
