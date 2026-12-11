package com.example.marketedge.model

import com.example.marketedge.data.MarketPulseData
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class BriefingRegime(val label: String) {
    CONSTRUCTIVE("CONSTRUCTIVE"),
    SELECTIVE("SELECTIVE"),
    CAUTIOUS("CAUTIOUS")
}

enum class RiskSeverity(val label: String) {
    HIGH("HIGH"),
    MEDIUM("ELEVATED"),
    WATCH("WATCH")
}

data class BriefingSectorItem(
    val sector: String,
    val avgChangePercent: Double,
    val avgRsScore: Int,
    val leaderSymbol: String,
    val stockCount: Int
)

data class BriefingOpportunity(
    val symbol: String,
    val companyName: String,
    val sector: String,
    val rsScore: Int,
    val setupTag: String,
    val rationale: String,
    val price: Double,
    val changePercent: Double
)

data class BriefingRisk(
    val title: String,
    val severity: RiskSeverity,
    val detail: String
)

data class BriefingEarningsHighlight(
    val symbol: String,
    val badge: String,
    val headline: String,
    val reactionPercent: Double?,
    val isUpcoming: Boolean
)

/**
 * Structured AI editorial layer generated via Firebase AI Logic (Gemini JSON Schema)
 * that enriches the quantitative Morning Briefing telemetry.
 */
data class MorningBriefingAiNarrative(
    val regime: BriefingRegime,
    val outlookHeadline: String,
    val outlookSummary: String,
    val fiiDiiStance: String,
    val fiiDiiInterpretation: String,
    val keyRisks: List<BriefingRisk>,
    val earningsSummary: String
)

/**
 * Full Bloomberg-style Morning Briefing model powering the dedicated homepage desk.
 */
data class MorningBriefing(
    val editionLabel: String,
    val generatedAtLabel: String,
    val isAiEnhanced: Boolean,
    val regime: BriefingRegime,
    val outlookHeadline: String,
    val outlookSummary: String,
    val topSectors: List<BriefingSectorItem>,
    val weakSectors: List<BriefingSectorItem>,
    val fiiDiiStance: String,
    val fiiDiiInterpretation: String,
    val latestFiiNetCr: Double,
    val latestDiiNetCr: Double,
    val netInstitutionalCr: Double,
    val topOpportunities: List<BriefingOpportunity>,
    val keyRisks: List<BriefingRisk>,
    val earningsSummary: String,
    val earningsHighlights: List<BriefingEarningsHighlight>
)

sealed interface BriefingAiState {
    data object Idle : BriefingAiState
    data object Generating : BriefingAiState
    data class Enhanced(val updatedAtLabel: String) : BriefingAiState
    data class Error(val message: String) : BriefingAiState
}

/**
 * Deterministic quantitative baseline synthesizer ensuring the Morning Briefing
 * renders rich, accurate institutional data immediately and merges Gemini AI editorial
 * commentary seamlessly when generated.
 */
object MorningBriefingGenerator {

    fun buildBaseline(
        pulse: MarketPulseData,
        stocks: List<ScreenerStock>,
        earnings: List<EarningsResult>,
        upcomingEarnings: List<UpcomingEarnings>,
        aiNarrative: MorningBriefingAiNarrative? = null
    ): MorningBriefing {
        val nowLabel = SimpleDateFormat("dd MMM, HH:mm", Locale.ENGLISH).format(Date())
        val breadth = pulse.breadth
        val adRatio = breadth.advances.toDouble() / breadth.declines.coerceAtLeast(1)

        val sectorStats = stocks.groupBy { it.sector }
            .map { (sector, list) ->
                BriefingSectorItem(
                    sector = sector,
                    avgChangePercent = list.map { it.changePercent }.average(),
                    avgRsScore = list.map { it.rsScore }.average().toInt(),
                    leaderSymbol = list.maxByOrNull { it.rsScore }?.symbol.orEmpty(),
                    stockCount = list.size
                )
            }

        val topSectors = sectorStats
            .sortedWith(compareByDescending<BriefingSectorItem> { it.avgRsScore }.thenByDescending { it.avgChangePercent })
            .take(3)

        val weakSectors = sectorStats
            .sortedWith(compareBy<BriefingSectorItem> { it.avgChangePercent }.thenBy { it.avgRsScore })
            .take(3)

        val latestFlow = pulse.fiiDiiFlows.firstOrNull()
        val fiiNet = latestFlow?.fiiNetCr ?: 0.0
        val diiNet = latestFlow?.diiNetCr ?: 0.0
        val combinedNet = fiiNet + diiNet

        val defaultRegime = when {
            breadth.advancePercent >= 56f && pulse.nifty500ChangePercent >= 0.0 -> BriefingRegime.CONSTRUCTIVE
            breadth.advancePercent < 44f || pulse.nifty50ChangePercent <= -0.8 -> BriefingRegime.CAUTIOUS
            else -> BriefingRegime.SELECTIVE
        }

        val defaultHeadline = when (defaultRegime) {
            BriefingRegime.CONSTRUCTIVE ->
                "Broad-Based Accumulation Holds as ${topSectors.firstOrNull()?.sector ?: "Leaders"} Drive Alpha"
            BriefingRegime.SELECTIVE ->
                "Rotational Tape: Stock-Specific RS Breakouts Outpace Headline Index"
            BriefingRegime.CAUTIOUS ->
                "Defensive Tone Emerges Amid Narrowing Breadth and Supply Overhead"
        }

        val defaultOutlookSummary = buildString {
            append("Nifty 50 sits at ${String.format("%,.1f", pulse.nifty50Level)} ")
            append("(${String.format("%+.2f", pulse.nifty50ChangePercent)}%) while Nifty 500 ")
            append("tracks ${String.format("%+.2f", pulse.nifty500ChangePercent)}% with ")
            append("${String.format("%.1f", breadth.advancePercent)}% advancing issues (A/D ${String.format("%.2f", adRatio)}x). ")
            append("Mid-cap participation shows ${breadth.midCapBreadth.percentAbove50Ema}% above 50 EMA ")
            append("with ${breadth.highs52W} fresh 52-week highs.")
        }

        val defaultFiiDiiStance = when {
            fiiNet >= 0 && diiNet >= 0 -> "SYNCHRONIZED BUYING"
            fiiNet < 0 && diiNet > kotlin.math.abs(fiiNet) -> "DII ABSORPTION"
            fiiNet < 0 && combinedNet < 0 -> "NET INSTITUTIONAL OUTFLOW"
            else -> "MIXED FLOWS"
        }

        val defaultFiiDiiInterpretation = when {
            fiiNet < 0 && diiNet > kotlin.math.abs(fiiNet) ->
                "Domestic institutions (+₹${String.format("%,.0f", diiNet)} Cr) fully absorbed FII selling " +
                    "(${String.format("%+,.0f", fiiNet)} Cr), leaving a +₹${String.format("%,.0f", combinedNet)} Cr liquidity cushion."
            fiiNet >= 0 && diiNet >= 0 ->
                "Both FIIs (+₹${String.format("%,.0f", fiiNet)} Cr) and DIIs (+₹${String.format("%,.0f", diiNet)} Cr) " +
                    "deployed fresh cash, reinforcing institutional risk appetite across large and mid-caps."
            else ->
                "Combined institutional cash flow stands at ${String.format("%+,.0f", combinedNet)} Cr " +
                    "(FII ${String.format("%+,.0f", fiiNet)} Cr vs DII ${String.format("%+,.0f", diiNet)} Cr); monitor follow-through."
        }

        val topOpportunities = stocks
            .sortedWith(
                compareByDescending<ScreenerStock> { it.rsScore }
                    .thenByDescending { if (it.isPocketPivot) 1 else 0 }
                    .thenByDescending { it.volumeMultiplier }
            )
            .take(3)
            .map { s ->
                val tag = when {
                    s.isPocketPivot -> "POCKET PIVOT"
                    s.isNear52WHigh -> "NEAR 52W HIGH"
                    s.rsScore >= 95 -> "RS SUPER LEADER"
                    else -> "STAGE-2 TREND"
                }
                val alpha = s.threeMonthReturnPercent - s.nifty500ThreeMonthReturn
                BriefingOpportunity(
                    symbol = s.symbol,
                    companyName = s.name,
                    sector = s.sector,
                    rsScore = s.rsScore,
                    setupTag = tag,
                    rationale = "RS ${s.rsScore} • ${String.format("%+.1f", alpha)}% 3M alpha • ${String.format("%.1f", s.volumeMultiplier)}x 20DMA vol",
                    price = s.currentPrice,
                    changePercent = s.changePercent
                )
            }

        val defaultRisks = buildList {
            if (fiiNet < -500.0) {
                add(
                    BriefingRisk(
                        title = "Persistent FII Cash Supply",
                        severity = RiskSeverity.HIGH,
                        detail = "Foreign desks sold ₹${String.format("%,.0f", kotlin.math.abs(fiiNet))} Cr in the latest session; heavyweights remain vulnerable to overhead supply."
                    )
                )
            }
            val highVolLeaders = stocks.filter { it.quantStats.standardDeviationAnnualized >= 38.0 }
            if (highVolLeaders.isNotEmpty()) {
                val topVol = highVolLeaders.maxByOrNull { it.quantStats.standardDeviationAnnualized }!!
                add(
                    BriefingRisk(
                        title = "Elevated Momentum Volatility",
                        severity = RiskSeverity.MEDIUM,
                        detail = "${highVolLeaders.size} tracked leaders carry >38% annualized volatility (led by ${topVol.symbol} at ${String.format("%.0f", topVol.quantStats.standardDeviationAnnualized)}%); size entries tightly."
                    )
                )
            }
            val misses = earnings.filter { it.verdict == EarningsVerdict.WEAK_MISS }
            if (misses.isNotEmpty()) {
                val sample = misses.take(2).joinToString(", ") { it.symbol }
                add(
                    BriefingRisk(
                        title = "Post-Earnings Air Pockets",
                        severity = RiskSeverity.WATCH,
                        detail = "${misses.size} recent result misses ($sample) drew swift institutional de-rating; avoid chasing ahead of scheduled filings."
                    )
                )
            }
            if (isEmpty()) {
                add(
                    BriefingRisk(
                        title = "Extended Short-Term Deviation",
                        severity = RiskSeverity.WATCH,
                        detail = "Watch for mean reversion toward the 21 EMA across top-decile RS leaders after multi-session advances."
                    )
                )
            }
        }.take(3)

        val publishedHighlights = earnings
            .sortedByDescending { kotlin.math.abs(it.priceReactionPercent) }
            .take(2)
            .map { e ->
                BriefingEarningsHighlight(
                    symbol = e.symbol,
                    badge = e.verdict.label.uppercase(),
                    headline = "${e.quarter}: PAT ${String.format("%+.1f", e.patYoy)}% YoY • Rev ${String.format("%+.1f", e.revenueYoy)}% YoY",
                    reactionPercent = e.priceReactionPercent,
                    isUpcoming = false
                )
            }

        val upcomingHighlight = upcomingEarnings.firstOrNull()?.let { u ->
            BriefingEarningsHighlight(
                symbol = u.symbol,
                badge = "UPCOMING ${u.expectedDate}",
                headline = "${u.companyName} • Implied move ±${String.format("%.1f", u.impliedMovePercent)}%",
                reactionPercent = null,
                isUpcoming = true
            )
        }

        val earningsHighlights = buildList {
            addAll(publishedHighlights)
            if (upcomingHighlight != null) add(upcomingHighlight)
        }

        val beatsCount = earnings.count { it.verdict == EarningsVerdict.STRONG_BEAT }
        val defaultEarningsSummary =
            "$beatsCount of ${earnings.size} tracked companies delivered Strong Beats; " +
                "${upcomingEarnings.size} marquee results lined up on the weekly calendar."

        return MorningBriefing(
            editionLabel = "MORNING DESK • ${pulse.asOfDate.uppercase()}",
            generatedAtLabel = nowLabel,
            isAiEnhanced = aiNarrative != null,
            regime = aiNarrative?.regime ?: defaultRegime,
            outlookHeadline = aiNarrative?.outlookHeadline?.ifBlank { defaultHeadline } ?: defaultHeadline,
            outlookSummary = aiNarrative?.outlookSummary?.ifBlank { defaultOutlookSummary } ?: defaultOutlookSummary,
            topSectors = topSectors,
            weakSectors = weakSectors,
            fiiDiiStance = aiNarrative?.fiiDiiStance?.ifBlank { defaultFiiDiiStance } ?: defaultFiiDiiStance,
            fiiDiiInterpretation = aiNarrative?.fiiDiiInterpretation?.ifBlank { defaultFiiDiiInterpretation } ?: defaultFiiDiiInterpretation,
            latestFiiNetCr = fiiNet,
            latestDiiNetCr = diiNet,
            netInstitutionalCr = combinedNet,
            topOpportunities = topOpportunities,
            keyRisks = aiNarrative?.keyRisks?.takeIf { it.isNotEmpty() } ?: defaultRisks,
            earningsSummary = aiNarrative?.earningsSummary?.ifBlank { defaultEarningsSummary } ?: defaultEarningsSummary,
            earningsHighlights = earningsHighlights
        )
    }
}
