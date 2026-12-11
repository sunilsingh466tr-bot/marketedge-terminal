package com.example.marketedge.data.pipeline

import com.example.marketedge.data.MarketPulseData
import com.example.marketedge.model.EarningsResult
import com.example.marketedge.model.IndexSummary
import com.example.marketedge.model.ScreenerStock
import com.example.marketedge.model.UpcomingEarnings

enum class CronSchedule(val label: String, val shortLabel: String, val intervalMs: Long) {
    EVERY_15_MIN("Every 15 Min", "15m", 15L * 60L * 1000L),
    EVERY_30_MIN("Every 30 Min", "30m", 30L * 60L * 1000L),
    HOURLY("Hourly", "1h", 60L * 60L * 1000L),
    DAILY("Daily (EOD)", "Daily", 24L * 60L * 60L * 1000L)
}

enum class PipelineStage(val label: String) {
    IDLE("Ready"),
    FETCHING("Data Sources"),
    VALIDATING("Validation Layer"),
    PERSISTING("Database Cache"),
    AI_GENERATING("AI Insight Gen"),
    PUBLISHED("Frontend Synced"),
    FALLBACK_ACTIVE("Cached Fallback")
}

data class PipelineStatusState(
    val schedule: CronSchedule = CronSchedule.EVERY_15_MIN,
    val isCronEnabled: Boolean = true,
    val autoAiSummaryEnabled: Boolean = true,
    val currentStage: PipelineStage = PipelineStage.PUBLISHED,
    val isRunning: Boolean = false,
    val lastRunTimestampMs: Long = System.currentTimeMillis(),
    val nextRunTimestampMs: Long = System.currentTimeMillis() + CronSchedule.EVERY_15_MIN.intervalMs,
    val lastValidationReport: DataValidationReport? = null,
    val isUsingCachedFallback: Boolean = false,
    val lastErrorMessage: String? = null,
    val totalRunsCount: Int = 0
)

data class ValidatedMarketBundle(
    val pulse: MarketPulseData,
    val indices: List<IndexSummary>,
    val stocks: List<ScreenerStock>,
    val earnings: List<EarningsResult>,
    val upcomingEarnings: List<UpcomingEarnings>
)
