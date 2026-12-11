package com.example.marketedge.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        ThesisNoteEntity::class,
        PipelineAuditLogEntity::class,
        CachedSnapshotEntity::class,
        SavedScreenerEntity::class,
        WatchlistItemEntity::class,
        RecentStockEntity::class
    ],
    version = 2,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun thesisNoteDao(): ThesisNoteDao
    abstract fun pipelineAuditDao(): PipelineAuditDao
    abstract fun cachedSnapshotDao(): CachedSnapshotDao
    abstract fun savedScreenerDao(): SavedScreenerDao
    abstract fun watchlistDao(): WatchlistDao
    abstract fun recentStockDao(): RecentStockDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        fun getInstance(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "marketedge_db"
                ).fallbackToDestructiveMigration().build()
                INSTANCE = instance
                instance
            }
        }
    }
}
