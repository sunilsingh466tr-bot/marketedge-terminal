package com.example.marketedge.data.pipeline

import android.util.Log
import com.example.marketedge.ai.AiUiState
import com.example.marketedge.ai.GeminiResearchRepository
import com.example.marketedge.data.MarketRepository
import com.example.marketedge.data.local.CachedSnapshotDao
import com.example.marketedge.data.local.CachedSnapshotEntity
import com.example.marketedge.data.local.PipelineAuditDao
import com.example.marketedge.data.local.PipelineAuditLogEntity
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private const val TAG = "MarketPipelineCoord"

/**
 * Orchestrates the 6-stage MarketEdge data pipeline:
 * Data Sources -> Scheduled Cron Jobs -> Data Validation Layer -> Room Database Cache & Audit Logs
 * -> Automatic Gemini AI Summary Generation -> Frontend UI.
 */
class MarketPipelineCoordinator(
    private val auditDao: PipelineAuditDao,
    private val snapshotDao: CachedSnapshotDao,
    private val geminiRepo: GeminiResearchRepository = GeminiResearchRepository()
) {
    private val _status = MutableStateFlow(PipelineStatusState())
    val status: StateFlow<PipelineStatusState> = _status.asStateFlow()

    private val _aiMarketSummaryState = MutableStateFlow<AiUiState>(AiUiState.Idle)
    val aiMarketSummaryState: StateFlow<AiUiState> = _aiMarketSummaryState.asStateFlow()

    private var lastValidatedBundle: ValidatedMarketBundle? = null

    fun setSchedule(schedule: CronSchedule) {
        val now = System.currentTimeMillis()
        _status.update {
            it.copy(
                schedule = schedule,
                nextRunTimestampMs = now + schedule.intervalMs
            )
        }
    }

    fun setCronEnabled(enabled: Boolean) {
        val now = System.currentTimeMillis()
        _status.update {
            it.copy(
                isCronEnabled = enabled,
                nextRunTimestampMs = now + it.schedule.intervalMs
            )
        }
    }

    fun setAutoAiSummaryEnabled(enabled: Boolean) {
        _status.update { it.copy(autoAiSummaryEnabled = enabled) }
    }

    /**
     * Executes a full pipeline cycle with validation, automated failure handling,
     * Room caching + audit logging, and optional Gemini AI summary generation.
     */
    suspend fun executeCycle(
        triggerType: String,
        simulateSourceFailure: Boolean = false,
        generateAiSummary: Boolean = _status.value.autoAiSummaryEnabled,
        onBundlePublished: (ValidatedMarketBundle) -> Unit
    ) {
        if (_status.value.isRunning) return

        val startMs = System.currentTimeMillis()
        val currentSchedule = _status.value.schedule

        _status.update {
            it.copy(
                isRunning = true,
                currentStage = PipelineStage.FETCHING,
                lastErrorMessage = null
            )
        }

        try {
            // Stage 1: Fetch Data Sources
            delay(180)
            if (simulateSourceFailure) {
                throw IllegalStateException("Upstream market feed returned HTTP 503 — activating cached fallback.")
            }

            val pulse = MarketRepository.getMarketPulse()
            val indices = MarketRepository.getIndices()
            val stocks = MarketRepository.getScreenerStocks()
            val earnings = MarketRepository.getEarningsResults()
            val upcoming = MarketRepository.getUpcomingEarnings()

            // Stage 2: Data Validation Layer
            _status.update { it.copy(currentStage = PipelineStage.VALIDATING) }
            delay(120)
            val validationReport = DataValidationLayer.validate(
                pulse = pulse,
                indices = indices,
                stocks = stocks,
                earnings = earnings
            )

            if (stocks.isEmpty()) {
                throw IllegalStateException("Validation rejected empty stock universe payload.")
            }

            val bundle = ValidatedMarketBundle(
                pulse = pulse,
                indices = indices,
                stocks = stocks,
                earnings = earnings,
                upcomingEarnings = upcoming
            )
            lastValidatedBundle = bundle

            // Stage 3: Persist validated cache snapshot to Room Database
            _status.update { it.copy(currentStage = PipelineStage.PERSISTING) }
            val existingCached = snapshotDao.getLatestSnapshotOnce()
            val timestampLabel = SimpleDateFormat("dd MMM HH:mm:ss", Locale.ENGLISH).format(Date())
            val previousAiSummary = existingCached?.aiMarketSummary.orEmpty()

            snapshotDao.saveSnapshot(
                CachedSnapshotEntity(
                    updatedAtMs = System.currentTimeMillis(),
                    asOfLabel = "Synced $timestampLabel • ${pulse.asOfDate}",
                    nifty50Level = pulse.nifty50Level,
                    nifty50ChangePercent = pulse.nifty50ChangePercent,
                    nifty500Level = pulse.nifty500Level,
                    nifty500ChangePercent = pulse.nifty500ChangePercent,
                    stockCount = stocks.size,
                    validationScore = validationReport.scoreLabel,
                    aiMarketSummary = previousAiSummary
                )
            )

            // Publish validated market data to frontend immediately
            onBundlePublished(bundle)

            // Stage 4: Automatic AI Insight Generation (Firebase AI Logic / Gemini)
            var aiUpdated = false
            if (generateAiSummary) {
                _status.update { it.copy(currentStage = PipelineStage.AI_GENERATING) }
                val summaryText = runAiMarketSummary(bundle)
                if (!summaryText.isNullOrBlank()) {
                    aiUpdated = true
                    snapshotDao.saveSnapshot(
                        CachedSnapshotEntity(
                            updatedAtMs = System.currentTimeMillis(),
                            asOfLabel = "Synced $timestampLabel • ${pulse.asOfDate}",
                            nifty50Level = pulse.nifty50Level,
                            nifty50ChangePercent = pulse.nifty50ChangePercent,
                            nifty500Level = pulse.nifty500Level,
                            nifty500ChangePercent = pulse.nifty500ChangePercent,
                            stockCount = stocks.size,
                            validationScore = validationReport.scoreLabel,
                            aiMarketSummary = summaryText
                        )
                    )
                }
            } else if (previousAiSummary.isNotBlank() && _aiMarketSummaryState.value is AiUiState.Idle) {
                _aiMarketSummaryState.value = AiUiState.Success(previousAiSummary)
            }

            val finishedMs = System.currentTimeMillis()
            val durationMs = (finishedMs - startMs).coerceAtLeast(1L)
            val statusLabel = if (validationReport.isHealthy) "SUCCESS" else "WARN"

            auditDao.insertLog(
                PipelineAuditLogEntity(
                    timestampMs = finishedMs,
                    triggerType = triggerType,
                    scheduleLabel = currentSchedule.shortLabel,
                    status = statusLabel,
                    recordsScanned = stocks.size + indices.size + earnings.size,
                    checksPassed = validationReport.passedCount,
                    checksTotal = validationReport.totalCount,
                    durationMs = durationMs,
                    usedCachedFallback = false,
                    aiSummaryUpdated = aiUpdated,
                    message = if (validationReport.isHealthy) {
                        "Validated ${stocks.size} stocks, ${indices.size} indices & ${earnings.size} earnings.${if (aiUpdated) " AI summary refreshed." else ""}"
                    } else {
                        "Completed with validation warning (${validationReport.scoreLabel})."
                    }
                )
            )

            _status.update {
                it.copy(
                    isRunning = false,
                    currentStage = PipelineStage.PUBLISHED,
                    lastRunTimestampMs = finishedMs,
                    nextRunTimestampMs = finishedMs + currentSchedule.intervalMs,
                    lastValidationReport = validationReport,
                    isUsingCachedFallback = false,
                    lastErrorMessage = null,
                    totalRunsCount = it.totalRunsCount + 1
                )
            }
        } catch (e: CancellationException) {
            _status.update { it.copy(isRunning = false) }
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Pipeline execution failed; activating cached fallback", e)
            val failedMs = System.currentTimeMillis()
            val durationMs = (failedMs - startMs).coerceAtLeast(1L)
            val cached = snapshotDao.getLatestSnapshotOnce()

            // Serve cached fallback bundle if present
            lastValidatedBundle?.let { onBundlePublished(it) }
            if (cached != null && cached.aiMarketSummary.isNotBlank()) {
                _aiMarketSummaryState.value = AiUiState.Success(cached.aiMarketSummary)
            }

            val fallbackDetail = if (cached != null) {
                "Source failure (${e.localizedMessage}). Serving cached snapshot (${cached.validationScore})."
            } else {
                "Source failure (${e.localizedMessage}). Retaining last in-memory snapshot."
            }

            auditDao.insertLog(
                PipelineAuditLogEntity(
                    timestampMs = failedMs,
                    triggerType = triggerType,
                    scheduleLabel = currentSchedule.shortLabel,
                    status = "FALLBACK",
                    recordsScanned = cached?.stockCount ?: 0,
                    checksPassed = _status.value.lastValidationReport?.passedCount ?: 0,
                    checksTotal = _status.value.lastValidationReport?.totalCount ?: 6,
                    durationMs = durationMs,
                    usedCachedFallback = true,
                    aiSummaryUpdated = false,
                    message = fallbackDetail
                )
            )

            _status.update {
                it.copy(
                    isRunning = false,
                    currentStage = PipelineStage.FALLBACK_ACTIVE,
                    lastRunTimestampMs = failedMs,
                    nextRunTimestampMs = failedMs + currentSchedule.intervalMs,
                    isUsingCachedFallback = true,
                    lastErrorMessage = e.localizedMessage ?: "Data source sync failed; serving cached fallback.",
                    totalRunsCount = it.totalRunsCount + 1
                )
            }
        }
    }

    suspend fun generateAiMarketSummaryOnly(bundle: ValidatedMarketBundle) {
        val summary = runAiMarketSummary(bundle)
        if (!summary.isNullOrBlank()) {
            val existing = snapshotDao.getLatestSnapshotOnce()
            if (existing != null) {
                snapshotDao.saveSnapshot(existing.copy(aiMarketSummary = summary))
            }
        }
    }

    private suspend fun runAiMarketSummary(bundle: ValidatedMarketBundle): String? {
        val context = geminiRepo.buildMarketContext(
            pulse = bundle.pulse,
            stocks = bundle.stocks,
            earnings = bundle.earnings
        )
        val prompt = """
$context

Write a crisp, institutional 3-bullet MarketEdge Executive Market Summary (under 110 words total):
- Bullet 1: Market breadth & Nifty 50 / Nifty 500 regime tone.
- Bullet 2: Institutional FII vs DII liquidity takeaway.
- Bullet 3: Top RS leadership sectors & earnings standout to watch.
        """.trimIndent()

        return try {
            _aiMarketSummaryState.value = AiUiState.Loading
            val generated = geminiRepo.streamResponse(
                prompt = prompt,
                onAttemptStart = { _aiMarketSummaryState.value = AiUiState.Loading },
                onDelta = { partial -> _aiMarketSummaryState.value = AiUiState.Streaming(partial) }
            )
            if (generated.isNotBlank()) {
                _aiMarketSummaryState.value = AiUiState.Success(generated)
                generated
            } else {
                _aiMarketSummaryState.value = AiUiState.Error("Gemini returned an empty market summary.")
                null
            }
        } catch (e: TimeoutCancellationException) {
            Log.e(TAG, "Auto AI market summary timed out", e)
            _aiMarketSummaryState.value = AiUiState.Error("AI summary timed out. Tap Refresh to retry.")
            null
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            val detail = geminiRepo.describeError(e, "AI market summary failed.")
            Log.e(TAG, "Auto AI market summary failed: $detail", e)
            _aiMarketSummaryState.value = AiUiState.Error(detail)
            null
        }
    }
}
