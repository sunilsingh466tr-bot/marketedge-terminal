package com.example.marketedge.ai

import android.util.Log
import com.example.marketedge.data.MarketPulseData
import com.example.marketedge.data.local.ThesisNoteEntity
import com.example.marketedge.model.EarningsResult
import com.example.marketedge.model.ScreenerStock
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout

private const val TAG = "GeminiResearchRepo"
private const val PRIMARY_MODEL_NAME = "gemini-4-hydrogen"
private const val FALLBACK_MODEL_NAME = "gemini-3.5-flash-lite"
private const val PRIMARY_TIMEOUT_MS = 25_000L
private const val FALLBACK_TIMEOUT_MS = 35_000L

private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
    "unavailable",
    "overloaded",
    "high demand",
    "resource exhausted",
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "deadline exceeded",
)

private const val SYSTEM_PROMPT = """
You are MarketEdge AI, a concise institutional-grade Indian equity research analyst inside the MarketEdge Terminal app.
Rules:
- Base your commentary strictly on the terminal snapshot provided in the prompt (NSE prices in ₹, Nifty 50/500 levels, RS percentile scores vs Nifty 500, moving averages, volume surge vs 20DMA, FII/DII cash flows in ₹ Cr, quarterly earnings, quant risk stats, and management guidance).
- Distinguish clearly between RS (Relative Strength percentile rank 0–99 vs Nifty 500) and RSI (14-period oscillator).
- Structure answers cleanly with short sections and crisp bullet points; keep responses focused, scannable, and practical for mobile reading.
- Do not fabricate prices, EPS figures, or filings not present in the provided context; state clearly when a metric is unavailable.
- Provide analytical and educational insights only—never personalized buy/sell investment advice.
"""

class GeminiResearchRepository {

    private val sharedSystemInstruction by lazy {
        content { text(SYSTEM_PROMPT.trimIndent()) }
    }

    private fun createModel(modelName: String, level: ThinkingLevel): GenerativeModel =
        Firebase.ai.generativeModel(
            modelName = modelName,
            generationConfig = generationConfig {
                temperature = 0.35f
                maxOutputTokens = 2048
                thinkingConfig = thinkingConfig {
                    thinkingLevel = level
                }
            },
            systemInstruction = sharedSystemInstruction
        )

    private val primaryModel by lazy {
        // gemini-4-hydrogen defaults to HIGH and rejects MINIMAL with HTTP 400; LOW keeps latency fast safely.
        createModel(modelName = PRIMARY_MODEL_NAME, level = ThinkingLevel.LOW)
    }

    private val fallbackModel by lazy {
        createModel(modelName = FALLBACK_MODEL_NAME, level = ThinkingLevel.MINIMAL)
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) {
            return true
        }
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
        }
        return false
    }

    private suspend fun <T> runWithFallback(
        block: suspend (GenerativeModel, String) -> T
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primaryModel, PRIMARY_MODEL_NAME) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model ($PRIMARY_MODEL_NAME) timed out after ${PRIMARY_TIMEOUT_MS}ms; falling back", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) {
                throw e
            }
            Log.w(TAG, "Primary model ($PRIMARY_MODEL_NAME) hit transient error; falling back", e)
        }
        return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallbackModel, FALLBACK_MODEL_NAME) }
    }

    /**
     * Streams Gemini output with split-timeout failover.
     * Calls [onAttemptStart] before each attempt so UI resets cleanly if fallback triggers mid-flight,
     * and [onDelta] only when a chunk carries non-empty visible text.
     */
    suspend fun streamResponse(
        prompt: String,
        onAttemptStart: () -> Unit,
        onDelta: (accumulatedText: String) -> Unit
    ): String {
        return runWithFallback { model, _ ->
            onAttemptStart()
            val accumulated = StringBuilder()
            model.generateContentStream(prompt).collect { chunk ->
                val delta = chunk.text
                if (!delta.isNullOrEmpty()) {
                    accumulated.append(delta)
                    onDelta(accumulated.toString())
                }
            }
            accumulated.toString()
        }
    }

    fun buildMarketContext(
        pulse: MarketPulseData,
        stocks: List<ScreenerStock>,
        earnings: List<EarningsResult>
    ): String {
        val topRs = stocks.sortedByDescending { it.rsScore }.take(8).joinToString("\n") { s ->
            "- ${s.symbol} (${s.sector}): ₹${String.format("%,.2f", s.currentPrice)} (${String.format("%+.2f", s.changePercent)}%), RS ${s.rsScore}, Dist 52W High ${String.format("%.1f", s.distanceFrom52WHighPercent)}%, Vol ${String.format("%.1f", s.volumeMultiplier)}x 20DMA, Beta ${String.format("%.2f", s.quantStats.betaNifty500)}"
        }
        val flows = pulse.fiiDiiFlows.take(3).joinToString("; ") { f ->
            "${f.date}: FII ${String.format("%+.0f", f.fiiNetCr)} Cr, DII ${String.format("%+.0f", f.diiNetCr)} Cr"
        }
        val recentEarnings = earnings.take(5).joinToString("\n") { e ->
            "- ${e.symbol} (${e.quarter}): Rev ₹${String.format("%,.0f", e.revenueCr)} Cr (${String.format("%+.1f", e.revenueYoy)}% YoY), PAT ₹${String.format("%,.0f", e.patCr)} Cr (${String.format("%+.1f", e.patYoy)}% YoY), Verdict: ${e.verdict.label}, Reaction: ${String.format("%+.1f", e.priceReactionPercent)}%"
        }
        val b = pulse.breadth
        return """
[MARKETEDGE LIVE SNAPSHOT — ${pulse.asOfDate}]
Nifty 50: ${String.format("%,.2f", pulse.nifty50Level)} (${String.format("%+.2f", pulse.nifty50ChangePercent)}%)
Nifty 500: ${String.format("%,.2f", pulse.nifty500Level)} (${String.format("%+.2f", pulse.nifty500ChangePercent)}%)
Breadth: ${b.advances} Advances vs ${b.declines} Declines (${String.format("%.1f", b.advancePercent)}% adv), 52W Highs ${b.highs52W} vs Lows ${b.lows52W}, Upper Circuits ${b.upperCircuit20}
Recent FII/DII Cash Flows: $flows

Top RS Momentum Leaders:
$topRs

Recent Quarterly Earnings:
$recentEarnings
        """.trimIndent()
    }

    fun buildStockContext(
        stock: ScreenerStock,
        savedThesis: ThesisNoteEntity?
    ): String {
        val q = stock.quantStats
        val c = stock.concall
        val takeaways = c.keyTakeaways.take(4).joinToString("; ")
        val thesisBlock = if (savedThesis != null && savedThesis.thesisText.isNotBlank()) {
            "User Saved Thesis: ${savedThesis.thesisText} | Catalysts: ${savedThesis.catalysts} | Target: ${savedThesis.targetValuation} | Risks: ${savedThesis.riskFactors}"
        } else {
            "User Saved Thesis: None recorded yet."
        }
        return """
[FOCUSED STOCK DOSSIER]
Symbol: ${stock.symbol} — ${stock.name} (${stock.sector}, ${stock.marketCapCategory})
Price: ₹${String.format("%,.2f", stock.currentPrice)} (${String.format("%+.2f", stock.changePercent)}% today)
52W Range: ₹${String.format("%,.2f", stock.low52W)} – ₹${String.format("%,.2f", stock.high52W)} (Dist from 52W High: ${String.format("%.1f", stock.distanceFrom52WHighPercent)}%)
Relative Strength: RS Rank ${stock.rsScore}/99 | 3M Return ${String.format("%+.1f", stock.threeMonthReturnPercent)}% vs Nifty 500 ${String.format("%+.1f", stock.nifty500ThreeMonthReturn)}%
Moving Averages: 21 EMA ₹${String.format("%,.0f", stock.ema21)}, 50 SMA ₹${String.format("%,.0f", stock.sma50)}, 200 SMA ₹${String.format("%,.0f", stock.sma200)}
Volume & Patterns: ${String.format("%.1f", stock.volumeMultiplier)}x 20DMA | Pocket Pivot: ${stock.isPocketPivot} | Patterns: ${stock.patterns.joinToString(", ").ifBlank { "None" }}
Quant Profile: Ann. Volatility ${String.format("%.1f", q.standardDeviationAnnualized)}%, Beta (N500) ${String.format("%.2f", q.betaNifty500)}, Alpha ${String.format("%+.1f", q.alphaAnnualizedPercent)}%, Sharpe ${String.format("%.2f", q.sharpeRatio)}, Max DD 1Y ${String.format("%.1f", q.maxDrawdown1YPercent)}%
Concall (${c.latestQuarter}, ${c.concallDate}): $takeaways
Management Guidance: ${c.managementGuidance.ifBlank { "Not specified" }}
Capex Pipeline: ${c.capexPlans.ifBlank { "Not specified" }}
$thesisBlock
        """.trimIndent()
    }
}
