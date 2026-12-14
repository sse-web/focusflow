@file:OptIn(ExperimentalLayoutApi::class, ExperimentalMaterial3Api::class)

package sse.focusflow.app.ui

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import android.app.DatePickerDialog
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import sse.focusflow.app.Filter
import sse.focusflow.app.TaskViewModel
import sse.focusflow.app.data.*
import kotlinx.coroutines.launch
import java.time.LocalDate

@Composable
fun TasksScreen(vm: TaskViewModel, snack: SnackbarHostState, onFocus: (String) -> Unit) {
    val tasks by vm.visible.collectAsStateWithLifecycle()
    val f by vm.filter.collectAsStateWithLifecycle()
    val tg by vm.tag.collectAsStateWithLifecycle()
    var quick by remember { mutableStateOf("") }
    var creating by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<TaskWithSubtasks?>(null) }
    var open by remember { mutableStateOf(setOf<String>()) }
    val scope = rememberCoroutineScope()

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item { Text("Tasks", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold) }
        item {
            OutlinedTextField(
                value = quick, onValueChange = { quick = it }, singleLine = true,
                placeholder = { Text("Add a task and press Enter…") },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { vm.quickAdd(quick); quick = "" }),
                trailingIcon = { IconButton({ creating = true }) { Icon(Icons.Default.Tune, "Add with details") } },
                modifier = Modifier.fillMaxWidth()
            )
        }
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(Filter.values().toList()) { x -> FilterChip(f == x, { vm.filter.value = x }, { Text(x.label) }) }
            }
        }
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item { FilterChip(tg == null, { vm.tag.value = null }, { Text("All subjects") }) }
                items(TAGS) { (n, c) ->
                    FilterChip(tg == n, { vm.tag.value = if (tg == n) null else n }, { Text(n) },
                        leadingIcon = { Box(Modifier.size(8.dp).background(c, CircleShape)) })
                }
            }
        }
        if (tasks.isEmpty()) item { EmptyState(f) }
        items(tasks, key = { it.task.id }) { t ->
            TaskCard(
                t, t.task.id in open, vm,
                onExpand = { open = if (t.task.id in open) open - t.task.id else open + t.task.id },
                onFocus = { onFocus(t.task.id) },
                onEdit = { editing = t },
                onDelete = {
                    vm.delete(t)
                    scope.launch {
                        val r = snack.showSnackbar("Task deleted", actionLabel = "Undo", duration = SnackbarDuration.Short)
                        if (r == SnackbarResult.ActionPerformed) vm.undoDelete()
                    }
                }
            )
        }
    }
    if (creating || editing != null) {
        TaskEditor(editing, onDismiss = { creating = false; editing = null }) { task, subs ->
            vm.save(task, subs, editing == null); creating = false; editing = null
        }
    }
}

@Composable
fun EmptyState(f: Filter) {
    val (icon, head, body) = when (f) {
        Filter.TODAY -> Triple("🌤", "Nothing due today", "Add a task above to plan your day.")
        Filter.UPCOMING -> Triple("🗓", "Nothing upcoming", "Plan ahead with a future due date.")
        Filter.COMPLETED -> Triple("🌱", "No completed tasks yet", "Finished tasks will show up here.")
        Filter.ALL -> Triple("✨", "Your list is empty", "Type a title above and press Enter.")
    }
    Column(Modifier.fillMaxWidth().padding(vertical = 40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(icon, fontSize = 40.sp)
        Text(head, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        Text(body, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
fun TaskCard(
    t: TaskWithSubtasks, expanded: Boolean, vm: TaskViewModel,
    onExpand: () -> Unit, onFocus: () -> Unit, onEdit: () -> Unit, onDelete: () -> Unit
) {
    val k = t.task
    val subDone = t.subtasks.count { it.isCompleted }
    val overdue = !k.isCompleted && k.dueDate != null && k.dueDate < LocalDate.now().toString()
    val alpha by animateFloatAsState(if (k.isCompleted) 0.6f else 1f, label = "done")
    val effort = buildList {
        if (k.estimatedMinutes != null) add("${k.loggedMinutes}m / ${k.estimatedMinutes}m")
        else if (k.loggedMinutes > 0) add("${k.loggedMinutes}m")
        if (k.estimatedPomodoros != null) add("🍅 ${k.completedPomodoros}/${k.estimatedPomodoros}")
    }
    Card(
        Modifier.fillMaxWidth().alpha(alpha).animateContentSize(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Row(Modifier.height(IntrinsicSize.Min)) {
            Box(Modifier.width(4.dp).fillMaxHeight().background(priorityColor(k.priority)))
            Column(Modifier.weight(1f)) {
                Row(Modifier.padding(horizontal = 4.dp, vertical = 4.dp), verticalAlignment = Alignment.Top) {
                    Checkbox(k.isCompleted, { vm.toggleDone(t) })
                    Column(Modifier.weight(1f).padding(top = 12.dp).clickable(onClick = onExpand)) {
                        Text(k.title, fontWeight = FontWeight.SemiBold,
                            textDecoration = if (k.isCompleted) TextDecoration.LineThrough else null)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.padding(top = 4.dp, bottom = 8.dp)) {
                            Text(k.subjectTag, color = tagColor(k.subjectTag), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            if (overdue) Text("Overdue · ${k.dueDate}", color = Color(0xFFD92D34), fontSize = 12.sp)
                            else if (k.dueDate != null && !k.isCompleted) Text(k.dueDate, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            if (t.subtasks.isNotEmpty()) Text("☑ $subDone/${t.subtasks.size}", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            effort.forEach { Text(it, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                        }
                    }
                    if (!k.isCompleted) FilledIconButton(onFocus, Modifier.padding(top = 4.dp)) { Icon(Icons.Default.PlayArrow, "Focus on task") }
                    IconButton(onExpand) { Icon(if (expanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore, "Details") }
                }
                if (expanded) {
                    Column(Modifier.padding(start = 16.dp, end = 12.dp, bottom = 8.dp)) {
                        if (k.notes.isNotBlank()) Text(k.notes, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        t.subtasks.forEach { s ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Checkbox(s.isCompleted, { vm.toggleSub(s) })
                                Text(s.title, textDecoration = if (s.isCompleted) TextDecoration.LineThrough else null)
                            }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            TextButton(onEdit) { Text("Edit") }
                            TextButton(onDelete) { Text("Delete") }
                            if (!k.isCompleted) {
                                IconButton({ vm.move(t, true) }) { Icon(Icons.Default.ArrowUpward, "Move up") }
                                IconButton({ vm.move(t, false) }) { Icon(Icons.Default.ArrowDownward, "Move down") }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun TaskEditor(initial: TaskWithSubtasks?, onDismiss: () -> Unit, onSave: (TaskEntity, List<SubtaskEntity>) -> Unit) {
    val base = initial?.task
    var title by remember { mutableStateOf(base?.title ?: "") }
    var notes by remember { mutableStateOf(base?.notes ?: "") }
    var pri by remember { mutableStateOf(base?.priority ?: "medium") }
    var tag by remember { mutableStateOf(base?.subjectTag ?: "General") }
    var due by remember { mutableStateOf(base?.dueDate) }
    var mins by remember { mutableStateOf(base?.estimatedMinutes?.toString() ?: "") }
    var poms by remember { mutableStateOf(base?.estimatedPomodoros?.toString() ?: "") }
    val subs = remember { mutableStateListOf<SubtaskEntity>().apply { addAll(initial?.subtasks ?: emptyList()) } }
    var newSub by remember { mutableStateOf("") }
    var newTag by remember { mutableStateOf(false) }
    val today = LocalDate.now()
    val ctx = LocalContext.current

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.padding(16.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(if (base == null) "New task" else "Edit task", style = MaterialTheme.typography.titleLarge)
            OutlinedTextField(title, { title = it }, label = { Text("Title") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(notes, { notes = it }, label = { Text("Notes") }, modifier = Modifier.fillMaxWidth())
            Text("Priority", style = MaterialTheme.typography.labelLarge)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("low", "medium", "high").forEach { p -> FilterChip(pri == p, { pri = p }, { Text(p) }) }
            }
            Text("Subject", style = MaterialTheme.typography.labelLarge)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TAGS.forEach { (n, _) -> FilterChip(tag == n, { tag = n }, { Text(n) }) }
                AssistChip({ newTag = true }, { Text("+ New") })
            }
            if (newTag) NewTagDialog({ newTag = false }) { tag = it; newTag = false }
            Text("Due", style = MaterialTheme.typography.labelLarge)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(due == today.toString(), { due = today.toString() }, { Text("Today") })
                FilterChip(due == today.plusDays(1).toString(), { due = today.plusDays(1).toString() }, { Text("Tomorrow") })
                val custom = due != null && due != today.toString() && due != today.plusDays(1).toString()
                FilterChip(custom, {
                    DatePickerDialog(ctx, { _, y, m, d -> due = LocalDate.of(y, m + 1, d).toString() }, today.year, today.monthValue - 1, today.dayOfMonth).show()
                }, { Text(if (custom) "📅 $due" else "Pick date") })
                FilterChip(due == null, { due = null }, { Text("No date") })
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(mins, { mins = it.filter(Char::isDigit) }, label = { Text("Target min") }, singleLine = true, modifier = Modifier.weight(1f))
                OutlinedTextField(poms, { poms = it.filter(Char::isDigit) }, label = { Text("Target 🍅") }, singleLine = true, modifier = Modifier.weight(1f))
            }
            Text("Subtasks", style = MaterialTheme.typography.labelLarge)
            subs.forEachIndexed { i, s ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(s.title, { subs[i] = s.copy(title = it) }, singleLine = true, modifier = Modifier.weight(1f))
                    IconButton({ subs.removeAt(i) }) { Icon(Icons.Default.Close, "Remove subtask") }
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(newSub, { newSub = it }, placeholder = { Text("Add a subtask") }, singleLine = true, modifier = Modifier.weight(1f))
                IconButton({
                    if (newSub.isNotBlank()) { subs.add(SubtaskEntity(taskId = base?.id ?: "", title = newSub.trim())); newSub = "" }
                }) { Icon(Icons.Default.Add, "Add subtask") }
            }
            Button(
                onClick = {
                    if (title.isNotBlank()) onSave(
                        (base ?: TaskEntity(title = "")).copy(
                            title = title.trim(), notes = notes.trim(), priority = pri, subjectTag = tag, dueDate = due,
                            estimatedMinutes = mins.toIntOrNull()?.takeIf { it > 0 },
                            estimatedPomodoros = poms.toIntOrNull()?.takeIf { it > 0 }
                        ), subs.toList()
                    )
                },
                enabled = title.isNotBlank(), modifier = Modifier.fillMaxWidth()
            ) { Text("Save") }
            Spacer(Modifier.height(24.dp))
        }
    }
}
