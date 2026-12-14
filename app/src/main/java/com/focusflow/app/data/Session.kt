package com.focusflow.app.data

import androidx.room.*
import kotlinx.coroutines.flow.Flow
import java.util.UUID

/** One finished (or ended-early) focus session. Snapshot fields keep analytics valid if a task is later deleted. */
@Entity(tableName = "sessions")
data class SessionEntity(
    @PrimaryKey val id: String = UUID.randomUUID().toString(),
    val taskId: String?,
    val subjectTag: String?,
    val minutes: Int,
    val startedAt: Long,
    val isPomodoro: Boolean
)

@Dao
interface SessionDao {
    @Insert suspend fun insert(s: SessionEntity)
    @Query("SELECT * FROM sessions ORDER BY startedAt DESC") fun observeAll(): Flow<List<SessionEntity>>
}
