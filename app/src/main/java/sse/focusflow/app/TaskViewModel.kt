package sse.focusflow.app

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.room.withTransaction
import sse.focusflow.app.data.*
import sse.focusflow.app.focus.FocusEngine
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.time.LocalDate

enum class Filter(val label: String) { TODAY("Today"), UPCOMING("Upcoming"), ALL("All"), COMPLETED("Completed") }

class TaskViewModel(app: Application) : AndroidViewModel(app) {
    private val db = AppDb.get(app)
    private val dao = db.tasks()

    val filter = MutableStateFlow(Filter.TODAY)
    val tag = MutableStateFlow<String?>(null)
    /** Task chosen for the focus timer (used from Step 2). */
    val activeTaskId = FocusEngine.activeTaskId

    val all = dao.observeAll().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val sessions = db.sessions().observeAll().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Re-evaluates at midnight so Today / Overdue stay correct without restarting the app.
    private val day = flow { while (true) { emit(LocalDate.now().toString()); delay(30_000) } }.distinctUntilChanged()

    val visible = combine(all, filter, tag, day) { list, f, t, today ->
        val a = list.filter { t == null || it.task.subjectTag == t }
        if (f == Filter.COMPLETED) a.filter { it.task.isCompleted }.sortedByDescending { it.task.completedAt ?: 0L }
        else {
            val open = a.filter { !it.task.isCompleted }
            when (f) {
                Filter.TODAY -> open.filter { it.task.dueDate?.let { d -> d <= today } == true }
                Filter.UPCOMING -> open.filter { it.task.dueDate?.let { d -> d > today } == true }
                else -> open
            }.sortedBy { it.task.sortOrder }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private var lastDeleted: TaskWithSubtasks? = null

    fun quickAdd(title: String) {
        if (title.isBlank()) return
        viewModelScope.launch {
            val due = when (filter.value) {
                Filter.TODAY -> LocalDate.now().toString()
                Filter.UPCOMING -> LocalDate.now().plusDays(1).toString()
                else -> null
            }
            dao.upsert(TaskEntity(title = title.trim(), subjectTag = tag.value ?: "General", dueDate = due, sortOrder = dao.maxOrder() + 1))
        }
    }

    fun save(t: TaskEntity, subs: List<SubtaskEntity>, isNew: Boolean) = viewModelScope.launch {
        db.withTransaction {
            val task = if (isNew) t.copy(sortOrder = dao.maxOrder() + 1) else t
            dao.upsert(task)
            dao.clearSubtasks(task.id)
            dao.upsertSubtasks(subs.filter { it.title.isNotBlank() }.mapIndexed { i, s -> s.copy(taskId = task.id, position = i) })
        }
    }

    fun toggleDone(t: TaskWithSubtasks) = viewModelScope.launch {
        val done = !t.task.isCompleted
        dao.upsert(t.task.copy(isCompleted = done, completedAt = if (done) System.currentTimeMillis() else null))
        if (done) t.subtasks.forEach { dao.updateSubtask(it.copy(isCompleted = true)) }
    }

    fun toggleSub(s: SubtaskEntity) = viewModelScope.launch { dao.updateSubtask(s.copy(isCompleted = !s.isCompleted)) }

    fun delete(t: TaskWithSubtasks) {
        lastDeleted = t
        if (activeTaskId.value == t.task.id) activeTaskId.value = null // edge case: deleting the active task
        viewModelScope.launch { dao.delete(t.task.id) }
    }

    fun undoDelete() = viewModelScope.launch {
        lastDeleted?.let { d -> db.withTransaction { dao.upsert(d.task); dao.upsertSubtasks(d.subtasks) } }
        lastDeleted = null
    }

    fun move(t: TaskWithSubtasks, up: Boolean) {
        val l = visible.value
        val i = l.indexOfFirst { it.task.id == t.task.id }
        val j = if (up) i - 1 else i + 1
        if (i < 0 || j < 0 || j >= l.size) return
        val a = l[i].task; val b = l[j].task
        viewModelScope.launch { db.withTransaction { dao.upsert(a.copy(sortOrder = b.sortOrder)); dao.upsert(b.copy(sortOrder = a.sortOrder)) } }
    }
}
