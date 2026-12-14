package com.focusflow.app.data

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Dao
interface TaskDao {
    @Transaction
    @Query("SELECT * FROM tasks ORDER BY sortOrder")
    fun observeAll(): Flow<List<TaskWithSubtasks>>

    @Upsert suspend fun upsert(t: TaskEntity)
    @Upsert suspend fun upsertSubtasks(s: List<SubtaskEntity>)
    @Update suspend fun updateSubtask(s: SubtaskEntity)
    @Query("DELETE FROM subtasks WHERE taskId = :id") suspend fun clearSubtasks(id: String)
    @Query("DELETE FROM tasks WHERE id = :id") suspend fun delete(id: String)
    @Query("SELECT COALESCE(MAX(sortOrder), 0) FROM tasks") suspend fun maxOrder(): Int
}

@Database(entities = [TaskEntity::class, SubtaskEntity::class], version = 1, exportSchema = false)
abstract class AppDb : RoomDatabase() {
    abstract fun tasks(): TaskDao

    companion object {
        @Volatile private var instance: AppDb? = null
        fun get(c: Context): AppDb = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(c.applicationContext, AppDb::class.java, "focusflow.db")
                .build().also { instance = it }
        }
    }
}
