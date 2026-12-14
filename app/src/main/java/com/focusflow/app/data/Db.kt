package com.focusflow.app.data

import android.content.Context
import androidx.room.*
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow

@Dao
interface TaskDao {
    @Transaction
    @Query("SELECT * FROM tasks ORDER BY sortOrder")
    fun observeAll(): Flow<List<TaskWithSubtasks>>

    @Query("SELECT * FROM tasks WHERE id = :id") suspend fun get(id: String): TaskEntity?
    @Query("UPDATE tasks SET loggedMinutes = loggedMinutes + :m, completedPomodoros = completedPomodoros + :p WHERE id = :id")
    suspend fun addProgress(id: String, m: Int, p: Int)

    @Upsert suspend fun upsert(t: TaskEntity)
    @Upsert suspend fun upsertSubtasks(s: List<SubtaskEntity>)
    @Update suspend fun updateSubtask(s: SubtaskEntity)
    @Query("DELETE FROM subtasks WHERE taskId = :id") suspend fun clearSubtasks(id: String)
    @Query("DELETE FROM tasks WHERE id = :id") suspend fun delete(id: String)
    @Query("SELECT COALESCE(MAX(sortOrder), 0) FROM tasks") suspend fun maxOrder(): Int
}

val MIGRATION_1_2 = object : Migration(1, 2) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("CREATE TABLE IF NOT EXISTS `sessions` (`id` TEXT NOT NULL, `taskId` TEXT, `subjectTag` TEXT, `minutes` INTEGER NOT NULL, `startedAt` INTEGER NOT NULL, `isPomodoro` INTEGER NOT NULL, PRIMARY KEY(`id`))")
    }
}

@Database(entities = [TaskEntity::class, SubtaskEntity::class, SessionEntity::class], version = 2, exportSchema = false)
abstract class AppDb : RoomDatabase() {
    abstract fun tasks(): TaskDao
    abstract fun sessions(): SessionDao

    companion object {
        @Volatile private var instance: AppDb? = null
        fun get(c: Context): AppDb = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(c.applicationContext, AppDb::class.java, "focusflow.db")
                .addMigrations(MIGRATION_1_2).build().also { instance = it }
        }
    }
}
