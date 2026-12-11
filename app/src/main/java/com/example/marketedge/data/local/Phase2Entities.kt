package com.example.marketedge.data.local

import androidx.room.Dao
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "pipeline_audit_logs")
data class PipelineAuditLogEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val timestampMs: Long,
    val triggerType: String,        // "CRON" or "MANUAL"
    val scheduleLabel: String,      // "15m", "30m", "1h", "Daily"
    val status: String,             // "SUCCESS", "WARN", "FALLBACK"
    val recordsScanned: Int,
    val checksPassed: Int,
    val checksTotal: Int,
    val durationMs: Long,
    val usedCachedFallback: Boolean,
    val aiSummaryUpdated: Boolean,
    val message: String
)

@Entity(tableName = "cached_snapshots")
data class CachedSnapshotEntity(
    @PrimaryKey val id: String = "latest_market_snapshot",
    val updatedAtMs: Long,
    val asOfLabel: String,
    val nifty50Level: Double,
    val nifty50ChangePercent: Double,
    val nifty500Level: Double,
    val nifty500ChangePercent: Double,
    val stockCount: Int,
    val validationScore: String,
    val aiMarketSummary: String
)

@Entity(tableName = "saved_screeners")
data class SavedScreenerEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val presetName: String,
    val sector: String,
    val minRsScore: Int,
    val marketCapFilter: String,
    val minVolumeMultiplier: Float,
    val sortName: String,
    val createdAtMs: Long = System.currentTimeMillis()
)

@Entity(tableName = "watchlist_items")
data class WatchlistItemEntity(
    @PrimaryKey val symbol: String,
    val companyName: String,
    val addedAtMs: Long = System.currentTimeMillis()
)

@Entity(tableName = "recent_stocks")
data class RecentStockEntity(
    @PrimaryKey val symbol: String,
    val companyName: String,
    val viewedAtMs: Long = System.currentTimeMillis()
)

@Dao
interface PipelineAuditDao {
    @Query("SELECT * FROM pipeline_audit_logs ORDER BY timestampMs DESC LIMIT 40")
    fun getRecentLogs(): Flow<List<PipelineAuditLogEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertLog(log: PipelineAuditLogEntity)

    @Query("DELETE FROM pipeline_audit_logs")
    suspend fun clearLogs()
}

@Dao
interface CachedSnapshotDao {
    @Query("SELECT * FROM cached_snapshots WHERE id = 'latest_market_snapshot' LIMIT 1")
    fun observeLatestSnapshot(): Flow<CachedSnapshotEntity?>

    @Query("SELECT * FROM cached_snapshots WHERE id = 'latest_market_snapshot' LIMIT 1")
    suspend fun getLatestSnapshotOnce(): CachedSnapshotEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveSnapshot(snapshot: CachedSnapshotEntity)
}

@Dao
interface SavedScreenerDao {
    @Query("SELECT * FROM saved_screeners ORDER BY createdAtMs DESC")
    fun getAllSavedScreeners(): Flow<List<SavedScreenerEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertScreener(screener: SavedScreenerEntity)

    @Query("DELETE FROM saved_screeners WHERE id = :id")
    suspend fun deleteScreener(id: Long)
}

@Dao
interface WatchlistDao {
    @Query("SELECT * FROM watchlist_items ORDER BY addedAtMs DESC")
    fun getWatchlist(): Flow<List<WatchlistItemEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun addToWatchlist(item: WatchlistItemEntity)

    @Query("DELETE FROM watchlist_items WHERE symbol = :symbol")
    suspend fun removeFromWatchlist(symbol: String)
}

@Dao
interface RecentStockDao {
    @Query("SELECT * FROM recent_stocks ORDER BY viewedAtMs DESC LIMIT 12")
    fun getRecentStocks(): Flow<List<RecentStockEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun recordView(item: RecentStockEntity)
}
