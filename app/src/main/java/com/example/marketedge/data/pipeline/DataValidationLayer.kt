package com.example.marketedge.data.pipeline

import com.example.marketedge.data.MarketPulseData
import com.example.marketedge.model.EarningsResult
import com.example.marketedge.model.IndexSummary
import com.example.marketedge.model.ScreenerStock

data class ValidationCheckResult(
    val id: String,
    val title: String,
    val passed: Boolean,
    val detail: String
)

data class DataValidationReport(
    val checks: List<ValidationCheckResult>,
    val validatedAtMs: Long = System.currentTimeMillis()
) {
    val passedCount: Int get() = checks.count { it.passed }
    val totalCount: Int get() = checks.size
    val isHealthy: Boolean get() = checks.all { it.passed }
    val scoreLabel: String get() = "$passedCount/$totalCount Checks Passed"
}

/**
 * Deterministic data quality validation layer executed on every scheduled or manual pipeline run.
 * Flags implausible prices, 52W range inversions, out-of-bounds RS scores, invalid betas,
 * missing flows, or duplicate tickers before data is published to the terminal.
 */
object DataValidationLayer {

    fun validate(
        pulse: MarketPulseData,
        indices: List<IndexSummary>,
        stocks: List<ScreenerStock>,
        earnings: List<EarningsResult>
    ): DataValidationReport {
        val checks = mutableListOf<ValidationCheckResult>()

        // 1. Universe Integrity & Duplicate Ticker Check
        val uniqueSymbols = stocks.map { it.symbol.uppercase() }.toSet()
        val hasDuplicates = uniqueSymbols.size != stocks.size
        checks += ValidationCheckResult(
            id = "universe_integrity",
            title = "Stock Universe & Unique Tickers",
            passed = stocks.isNotEmpty() && !hasDuplicates,
            detail = if (!hasDuplicates) "${stocks.size} unique NSE symbols verified"
            else "Detected ${stocks.size - uniqueSymbols.size} duplicate symbol(s)"
        )

        // 2. Price & 52-Week Range Sanity Check
        val rangeAnomalies = stocks.filter { s ->
            s.currentPrice <= 0.0 || s.low52W <= 0.0 || s.low52W >= s.high52W ||
                s.currentPrice < s.low52W * 0.98 || s.currentPrice > s.high52W * 1.05
        }
        checks += ValidationCheckResult(
            id = "price_52w_bounds",
            title = "Price & 52-Week Range Bounds",
            passed = rangeAnomalies.isEmpty(),
            detail = if (rangeAnomalies.isEmpty()) "All ${stocks.size} stocks within valid 52W envelopes"
            else "${rangeAnomalies.size} range anomalies (${rangeAnomalies.take(2).joinToString { it.symbol }})"
        )

        // 3. Relative Strength Percentile Bounds (0..99)
        val rsOutOfRange = stocks.filter { it.rsScore !in 0..99 }
        checks += ValidationCheckResult(
            id = "rs_bounds",
            title = "RS Percentile Normalization (0–99)",
            passed = rsOutOfRange.isEmpty(),
            detail = if (rsOutOfRange.isEmpty()) "RS ranks normalized cleanly against Nifty 500"
            else "${rsOutOfRange.size} symbols outside 0–99 RS scale"
        )

        // 4. Quantitative Beta & Volatility Sanity Check
        val quantAnomalies = stocks.filter { s ->
            val q = s.quantStats
            q.standardDeviationAnnualized.isNaN() ||
                q.standardDeviationAnnualized <= 0.0 ||
                q.standardDeviationAnnualized > 150.0 ||
                q.betaNifty500.isNaN() ||
                q.betaNifty500 < -2.0 || q.betaNifty500 > 4.0
        }
        checks += ValidationCheckResult(
            id = "quant_sanity",
            title = "Quantitative Volatility & Beta Checks",
            passed = quantAnomalies.isEmpty(),
            detail = if (quantAnomalies.isEmpty()) "Volatility & Nifty 500 beta within statistical bounds"
            else "${quantAnomalies.size} suspicious beta/volatility readings flagged"
        )

        // 5. Index & Market Breadth Consistency
        val breadthValid = pulse.breadth.advances > 0 &&
            pulse.breadth.declines > 0 &&
            pulse.fiiDiiFlows.isNotEmpty() &&
            indices.all { it.currentPrice > 0.0 && it.low52W < it.high52W }
        checks += ValidationCheckResult(
            id = "breadth_flows",
            title = "Breadth, Index Matrix & FII/DII Flows",
            passed = breadthValid,
            detail = if (breadthValid) "${indices.size} indices & ${pulse.fiiDiiFlows.size} FII/DII sessions validated"
            else "Missing or inverted index/breadth telemetry detected"
        )

        // 6. Earnings Results Completeness
        val earningsValid = earnings.isNotEmpty() && earnings.all {
            it.revenueCr > 0.0 && it.quarter.isNotBlank() && it.symbol.isNotBlank()
        }
        checks += ValidationCheckResult(
            id = "earnings_integrity",
            title = "Earnings Filings & Surprise Telemetry",
            passed = earningsValid,
            detail = if (earningsValid) "${earnings.size} quarterly earnings dossiers verified"
            else "Incomplete quarterly result payload detected"
        )

        return DataValidationReport(checks = checks)
    }
}
