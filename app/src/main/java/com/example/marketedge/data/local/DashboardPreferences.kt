package com.example.marketedge.data.local

import android.content.Context

enum class DashboardWidgetId(
    val title: String,
    val description: String,
    val defaultVisible: Boolean = true
) {
    MORNING_BRIEFING(
        title = "Morning Briefing Desk",
        description = "Bloomberg-style outlook, sectors, flows, opportunities, risks & earnings"
    ),
    PIPELINE_STATUS(
        title = "Data Pipeline Health",
        description = "Live validation score, cron scheduler & cache failover status"
    ),
    AI_SUMMARY(
        title = "AI Executive Summary",
        description = "Quick 3-bullet Gemini market regime synthesis"
    ),
    QUICK_DISCOVERY(
        title = "Watchlist & Quick Access",
        description = "1-tap access to pinned stocks, recent views & saved screeners"
    ),
    SECTOR_HEATMAP(
        title = "Sector Strength Heatmap",
        description = "Visual tile grid of sector returns and average RS leadership"
    ),
    FII_DII_FLOWS(
        title = "Institutional FII / DII Flows",
        description = "Daily foreign vs domestic cash flow cards & diverging bar chart"
    ),
    MARKET_BREADTH(
        title = "NSE Breadth & Internals",
        description = "Advance/decline ratio, 52W highs/lows & market-cap EMA breadth"
    ),
    MARKET_PULSE_FEED(
        title = "Market Pulse Takeaways",
        description = "Filterable exchange telemetry bullets & institutional catalysts"
    )
}

data class DashboardWidgetItem(
    val id: DashboardWidgetId,
    val isVisible: Boolean
)

/**
 * Lightweight client-side persistence for Dark/Light theme and customizable
 * homepage dashboard widget visibility & ordering.
 */
class DashboardPreferences(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun loadDarkTheme(): Boolean = prefs.getBoolean(KEY_DARK_THEME, true)

    fun saveDarkTheme(isDark: Boolean) {
        prefs.edit().putBoolean(KEY_DARK_THEME, isDark).apply()
    }

    fun loadWidgetLayout(): List<DashboardWidgetItem> {
        val raw = prefs.getString(KEY_WIDGET_LAYOUT, null)
        if (raw.isNullOrBlank()) return defaultLayout()

        val parsed = raw.split("|").mapNotNull { entry ->
            val parts = entry.split(":")
            if (parts.size != 2) return@mapNotNull null
            val id = runCatching { DashboardWidgetId.valueOf(parts[0]) }.getOrNull() ?: return@mapNotNull null
            DashboardWidgetItem(id = id, isVisible = parts[1] == "1")
        }.distinctBy { it.id }.toMutableList()

        // Ensure any newly introduced widget IDs are appended cleanly
        DashboardWidgetId.values().forEach { id ->
            if (parsed.none { it.id == id }) {
                parsed.add(DashboardWidgetItem(id = id, isVisible = id.defaultVisible))
            }
        }
        return parsed
    }

    fun saveWidgetLayout(items: List<DashboardWidgetItem>) {
        val encoded = items.joinToString("|") { "${it.id.name}:${if (it.isVisible) "1" else "0"}" }
        prefs.edit().putString(KEY_WIDGET_LAYOUT, encoded).apply()
    }

    companion object {
        private const val PREFS_NAME = "marketedge_ui_prefs"
        private const val KEY_DARK_THEME = "dark_theme_enabled"
        private const val KEY_WIDGET_LAYOUT = "dashboard_widget_layout_v1"

        fun defaultLayout(): List<DashboardWidgetItem> =
            DashboardWidgetId.values().map { DashboardWidgetItem(id = it, isVisible = it.defaultVisible) }

        fun compactFocusLayout(): List<DashboardWidgetItem> =
            DashboardWidgetId.values().map { id ->
                val visible = id in setOf(
                    DashboardWidgetId.MORNING_BRIEFING,
                    DashboardWidgetId.QUICK_DISCOVERY,
                    DashboardWidgetId.SECTOR_HEATMAP,
                    DashboardWidgetId.FII_DII_FLOWS
                )
                DashboardWidgetItem(id = id, isVisible = visible)
            }
    }
}
