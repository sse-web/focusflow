package com.focusflow.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.focusflow.app.TaskViewModel
import com.focusflow.app.data.*
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.TextStyle
import java.util.Locale

@Composable
fun StatsScreen(vm: TaskViewModel) {
    val tasks by vm.all.collectAsStateWithLifecycle()
    val sessions by vm.sessions.collectAsStateWithLifecycle()
    val blocks by BlockStats.counts.collectAsStateWithLifecycle()
    val today = LocalDate.now()
    val done = tasks.filter { it.task.isCompleted }
    val weekAgo = System.currentTimeMillis() - 7L * 24 * 3600 * 1000
    val total = sessions.sumOf { it.minutes }
    val sub = MaterialTheme.colorScheme.onSurfaceVariant
    val bySubject = sessions.groupBy { it.subjectTag ?: "No task" }.mapValues { e -> e.value.sumOf { it.minutes } }
    val doneBySubject = done.groupingBy { it.task.subjectTag }.eachCount()
    val rows = (bySubject.keys + doneBySubject.keys).map { Triple(it, bySubject[it] ?: 0, doneBySubject[it] ?: 0) }.sortedByDescending { it.second }
    val maxMin = rows.maxOfOrNull { it.second }?.coerceAtLeast(1) ?: 1
    val week = (6 downTo 0).map { i -> today.minusDays(i.toLong()).let { d -> d to sessions.filter { it.day() == d }.sumOf { it.minutes } } }
    val maxDay = week.maxOf { it.second }.coerceAtLeast(1)
    val weekBlocks = (0..6).sumOf { blocks[today.minusDays(it.toLong()).toString()] ?: 0 }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Analytics", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Tile("${done.size}", "Tasks completed", Modifier.weight(1f))
            Tile("${done.count { (it.task.completedAt ?: 0L) > weekAgo }}", "This week", Modifier.weight(1f))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Tile("${total / 60}h ${total % 60}m", "Total focus", Modifier.weight(1f))
            Tile("${sessions.size}", "Sessions", Modifier.weight(1f))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Tile("🔥 ${streakDays(sessions)}", "Day streak", Modifier.weight(1f))
            Tile("🛡 $weekBlocks", "Blocked this week", Modifier.weight(1f))
        }

        Text("Time by subject", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (rows.isEmpty()) Text("Finish a focus session to see time per subject.", color = sub)
                rows.forEach { (name, m, d) ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(name, Modifier.width(84.dp), fontSize = 14.sp)
                        Box(Modifier.weight(1f).height(10.dp).background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(5.dp))) {
                            Box(Modifier.fillMaxWidth(m.toFloat() / maxMin).fillMaxHeight().background(if (name == "No task") Color(0xFF8A8F98) else tagColor(name), RoundedCornerShape(5.dp)))
                        }
                        Text("  ${m}m · $d done", fontSize = 12.sp, color = sub)
                    }
                }
            }
        }

        Text("Last 7 days (minutes)", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
            Row(Modifier.padding(14.dp).fillMaxWidth().height(150.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Bottom) {
                week.forEach { (d, m) ->
                    Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Bottom) {
                        if (m > 0) Text("$m", fontSize = 11.sp, color = sub)
                        Box(Modifier.fillMaxWidth().height((m.toFloat() / maxDay * 90).coerceAtLeast(3f).dp).background(MaterialTheme.colorScheme.primary, RoundedCornerShape(topStart = 6.dp, topEnd = 6.dp)))
                        Text(d.dayOfWeek.getDisplayName(TextStyle.SHORT, Locale.getDefault()), fontSize = 11.sp, color = sub)
                    }
                }
            }
        }
    }
}
