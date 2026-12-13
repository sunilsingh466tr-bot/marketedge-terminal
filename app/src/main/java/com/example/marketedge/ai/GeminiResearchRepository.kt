package com.example.marketedge.ai

import android.util.Log
import com.example.marketedge.data.MarketPulseData
import com.example.marketedge.data.local.ThesisNoteEntity
import com.example.marketedge.model.BriefingRegime
import com.example.marketedge.model.BriefingRisk
import com.example.marketedge.model.EarningsResult
import com.example.marketedge.model.MorningBriefingAiNarrative
import com.example.marketedge.model.RiskSeverity
import com.example.marketedge.model.ScreenerStock
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.Schema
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
import org.json.JSONObject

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

    private val morningBriefingSchema by lazy {
        Schema.obj(
            properties = mapOf(
                "regime" to Schema.enumeration(
                    values = listOf("CONSTRUCTIVE", "SELECTIVE", "CAUTIOUS"),
                    description = "Overall market regime classification"
                ),
                "outlookHeadline" to Schema.string(
                    description = "Punchy Bloomberg-style morning desk headline under 14 words"
                ),
                "outlookSummary" to Schema.string(
                    description = "2 concise sentences on Nifty 50/500 tape, breadth, and leadership"
                ),
                "fiiDiiStance" to Schema.string(
                    description = "Short 2-3 word institutional flow tag such as DII ABSORPTION or SYNCHRONIZED BUYING"
                ),
                "fiiDiiInterpretation" to Schema.string(
                    description = "1-2 crisp sentences interpreting latest FII vs DII cash flow dynamics in ₹ Cr"
                ),
                "keyRisks" to Schema.array(
                    items = Schema.obj(
                        properties = mapOf(
                            "title" to Schema.string(description = "Short risk headline (3-5 words)"),
                            "severity" to Schema.enumeration(
                                values = listOf("HIGH", "MEDIUM", "WATCH"),
                                description = "Risk urgency tier"
                            ),
                            "detail" to Schema.string(description = "Single sentence explaining the risk from the telemetry")
                        )
                    ),
                    description = "2 to 3 key market or portfolio risk watchpoints"
                ),
                "earningsSummary" to Schema.string(
                    description = "1-2 sentences summarizing quarterly earnings beat/miss momentum and key watchpoints"
                )
            )
        )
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

    private fun createBriefingModel(modelName: String, level: ThinkingLevel): GenerativeModel =
        Firebase.ai.generativeModel(
            modelName = modelName,
            generationConfig = generationConfig {
                temperature = 0.25f
                responseMimeType = "application/json"
                responseSchema = morningBriefingSchema
                maxOutputTokens = 4096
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

    private val primaryBriefingModel by lazy {
        createBriefingModel(modelName = PRIMARY_MODEL_NAME, level = ThinkingLevel.LOW)
    }

    private val fallbackBriefingModel by lazy {
        createBriefingModel(modelName = FALLBACK_MODEL_NAME, level = ThinkingLevel.MINIMAL)
    }

    private fun hasNonTransientCause(e: Throwable): Boolean {
        return generateSequence(e) { it.cause }.any { cause ->
            val msg = cause.message.orEmpty().lowercase()
            "app check" in msg ||
                "appcheck" in msg ||
                "api key" in msg ||
                "invalid_argument" in msg ||
                "permission_denied" in msg ||
                "unauthenticated" in msg ||
                NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(msg)
        }
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (hasNonTransientCause(e)) {
            return false
        }
        if (e is RequestTimeoutException || e is QuotaExceededException) {
            return true
        }
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
        }
        if (e is com.google.firebase.ai.type.UnknownException) {
            // APIController.generateContentStream wraps transient Ktor/IO/SSE transport failures
            // in UnknownException("Something unexpected happened.", cause). Fail over to the
            // lighter fallback model unless the cause chain indicates a 400/401/403/App Check error.
            return true
        }
        return false
    }

    fun describeError(e: Exception, defaultMessage: String): String {
        val rootCause = generateSequence<Throwable>(e) { it.cause }.lastOrNull()
        val raw = when {
            e is com.google.firebase.ai.type.UnknownException && rootCause != null && rootCause !== e ->
                rootCause.localizedMessage?.takeIf { it.isNotBlank() }
                    ?: "${rootCause.javaClass.simpleName}: ${e.localizedMessage ?: defaultMessage}"
            else -> e.localizedMessage?.takeIf { it.isNotBlank() } ?: defaultMessage
        }
        return if (raw.equals("Something unexpected happened.", ignoreCase = true)) {
            defaultMessage
        } else {
            raw
        }
    }

    private suspend fun <T> runWithFallback(
        primary: GenerativeModel = primaryModel,
        fallback: GenerativeModel = fallbackModel,
        block: suspend (GenerativeModel, String) -> T
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primary, PRIMARY_MODEL_NAME) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model ($PRIMARY_MODEL_NAME) timed out after ${PRIMARY_TIMEOUT_MS}ms; falling back", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) {
                throw e
            }
            Log.w(TAG, "Primary model ($PRIMARY_MODEL_NAME) hit transient error (${describeError(e, "transport error")}); falling back", e)
        }

        return try {
            withTimeout(FALLBACK_TIMEOUT_MS) { block(fallback, FALLBACK_MODEL_NAME) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            // One brief retry on transient cold-boot transport/SSE UnknownException before surfacing
            if (e is com.google.firebase.ai.type.UnknownException && !hasNonTransientCause(e)) {
                currentCoroutineContext().ensureActive()
                Log.w(TAG, "Fallback model ($FALLBACK_MODEL_NAME) hit transient UnknownException; retrying once", e)
                kotlinx.coroutines.delay(900L)
                withTimeout(FALLBACK_TIMEOUT_MS) { block(fallback, FALLBACK_MODEL_NAME) }
            } else {
                throw e
            }
        }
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

    /**
     * Generates a structured Bloomberg-style Morning Briefing editorial overlay via
     * Firebase AI Logic (`responseSchema`) with streaming accumulation and failover.
     */
    suspend fun generateMorningBriefingNarrative(
        pulse: MarketPulseData,
        stocks: List<ScreenerStock>,
        earnings: List<EarningsResult>
    ): MorningBriefingAiNarrative {
        val context = buildMarketContext(pulse = pulse, stocks = stocks, earnings = earnings)
        val prompt = """
$context

Generate today's Bloomberg-style MarketEdge Morning Briefing strictly from the snapshot above.
Keep every field crisp, data-backed, institutional, and immediately scannable on mobile.
        """.trimIndent()

        val jsonText = runWithFallback(
            primary = primaryBriefingModel,
            fallback = fallbackBriefingModel
        ) { model, _ ->
            val buffer = StringBuilder()
            model.generateContentStream(prompt).collect { chunk ->
                val delta = chunk.text
                if (!delta.isNullOrEmpty()) {
                    buffer.append(delta)
                }
            }
            buffer.toString().trim()
        }

        if (jsonText.isBlank()) {
            throw IllegalStateException("Gemini returned an empty Morning Briefing payload.")
        }

        val root = JSONObject(jsonText)
        val regime = runCatching {
            BriefingRegime.valueOf(root.optString("regime", "SELECTIVE").uppercase())
        }.getOrDefault(BriefingRegime.SELECTIVE)

        val risksJson = root.optJSONArray("keyRisks")
        val risks = mutableListOf<BriefingRisk>()
        if (risksJson != null) {
            for (i in 0 until risksJson.length()) {
                val item = risksJson.optJSONObject(i) ?: continue
                val title = item.optString("title").trim()
                val detail = item.optString("detail").trim()
                if (title.isNotEmpty() && detail.isNotEmpty()) {
                    val severity = runCatching {
                        RiskSeverity.valueOf(item.optString("severity", "WATCH").uppercase())
                    }.getOrDefault(RiskSeverity.WATCH)
                    risks.add(BriefingRisk(title = title, severity = severity, detail = detail))
                }
            }
        }

        return MorningBriefingAiNarrative(
            regime = regime,
            outlookHeadline = root.optString("outlookHeadline").trim(),
            outlookSummary = root.optString("outlookSummary").trim(),
            fiiDiiStance = root.optString("fiiDiiStance").trim(),
            fiiDiiInterpretation = root.optString("fiiDiiInterpretation").trim(),
            keyRisks = risks.take(3),
            earningsSummary = root.optString("earningsSummary").trim()
        )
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
