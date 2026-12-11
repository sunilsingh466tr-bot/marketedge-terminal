package com.example.marketedge.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.marketedge.ai.AiUiState
import com.example.marketedge.data.local.RecentStockEntity
import com.example.marketedge.data.local.SavedScreenerEntity
import com.example.marketedge.data.local.WatchlistItemEntity
import com.example.marketedge.model.ScreenerStock
import com.example.ui.theme.*

/**
 * Automatic Gemini AI Executive Market Summary card displayed on the Dashboard.
 */
@Composable
fun AiMarketSummaryCard(
    summaryState: AiUiState,
    onRefreshSummary: () -> Unit,
    onOpenAiCopilot: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isBusy = summaryState is AiUiState.Loading || summaryState is AiUiState.Streaming

    TerminalCardContainer(
        modifier = modifier,
        borderColor = CyanRS.copy(alpha = 0.4f)
    ) {
        TerminalSectionHeader(
            title = "AI EXECUTIVE MARKET SUMMARY",
            subtitle = "Auto-generated on pipeline sync via Gemini",
            trailing = {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    IconButton(
                        onClick = onRefreshSummary,
                        enabled = !isBusy,
                        modifier = Modifier
                            .size(34.dp)
                            .clip(MarketRadius.Sm)
                            .background(TerminalCard)
                            .testTag("dashboard_ai_summary_refresh")
                    ) {
                        Icon(
                            imageVector = Icons.Default.AutoAwesome,
                            contentDescription = "Generate or refresh AI market summary",
                            tint = CyanRS,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                    IconButton(
                        onClick = onOpenAiCopilot,
                        modifier = Modifier
                            .size(34.dp)
                            .clip(MarketRadius.Sm)
                            .background(TerminalCard)
                            .testTag("dashboard_open_ai_copilot")
                    ) {
                        Icon(
                            imageVector = Icons.Default.OpenInFull,
                            contentDescription = "Open AI Research Copilot",
                            tint = TextSecondary,
                            modifier = Modifier.size(15.dp)
                        )
                    }
                }
            }
        )

        Spacer(modifier = Modifier.height(10.dp))

        when (summaryState) {
            is AiUiState.Idle -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MarketRadius.Md)
                        .background(TerminalCard)
                        .clickable { onRefreshSummary() }
                        .padding(12.dp)
                        .testTag("dashboard_generate_ai_summary_cta"),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Tap to generate a live Gemini summary of today's breadth, FII/DII flows & RS leadership.",
                        fontSize = 11.sp,
                        lineHeight = 16.sp,
                        color = TextSecondary,
                        modifier = Modifier.weight(1f)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    StatusPill(label = "GENERATE", accentColor = CyanRS, showDot = false)
                }
            }

            is AiUiState.Loading -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MarketRadius.Md)
                        .background(TerminalCard)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(13.dp),
                            strokeWidth = 2.dp,
                            color = CyanRS
                        )
                        Text(
                            text = "Synthesizing market breadth, FII/DII flows & RS leaders…",
                            fontSize = 10.sp,
                            color = TextSecondary
                        )
                    }
                    ShimmerSkeletonBox(modifier = Modifier.fillMaxWidth().height(11.dp))
                    ShimmerSkeletonBox(modifier = Modifier.fillMaxWidth(0.92f).height(11.dp))
                    ShimmerSkeletonBox(modifier = Modifier.fillMaxWidth(0.74f).height(11.dp))
                }
            }

            is AiUiState.Streaming -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MarketRadius.Md)
                        .background(TerminalCard)
                        .padding(12.dp)
                ) {
                    Text(
                        text = summaryState.text,
                        fontSize = 12.sp,
                        lineHeight = 18.sp,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    LinearProgressIndicator(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(2.dp),
                        color = CyanRS,
                        trackColor = TerminalBorder
                    )
                }
            }

            is AiUiState.Success -> {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MarketRadius.Md)
                        .background(TerminalCard)
                        .padding(12.dp)
                        .testTag("dashboard_ai_summary_content")
                ) {
                    Text(
                        text = summaryState.text,
                        fontSize = 12.sp,
                        lineHeight = 18.sp,
                        color = TextPrimary
                    )
                }
            }

            is AiUiState.Error -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MarketRadius.Md)
                        .background(BearishRed.copy(alpha = 0.10f))
                        .border(1.dp, BearishRed.copy(alpha = 0.4f), MarketRadius.Md)
                        .padding(10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = summaryState.message,
                        fontSize = 11.sp,
                        color = BearishRed,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(onClick = onRefreshSummary) {
                        Text("Retry", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = BearishRed)
                    }
                }
            }
        }
    }
}

/**
 * Fast Navigation Strip providing 1-tap access to Watchlist, Recently Viewed Stocks, and Saved Screeners.
 */
@Composable
fun QuickDiscoveryStrip(
    allStocks: List<ScreenerStock>,
    watchlistItems: List<WatchlistItemEntity>,
    recentStocks: List<RecentStockEntity>,
    savedScreeners: List<SavedScreenerEntity>,
    onStockClick: (String) -> Unit,
    onSavedScreenerClick: (SavedScreenerEntity) -> Unit,
    onOpenSearch: () -> Unit,
    modifier: Modifier = Modifier
) {
    val stockMap = allStocks.associateBy { it.symbol.uppercase() }
    val topLeaders = allStocks.sortedByDescending { it.rsScore }.take(6)

    TerminalCardContainer(
        modifier = modifier,
        contentPadding = PaddingValues(12.dp)
    ) {
        TerminalSectionHeader(
            title = "QUICK ACCESS & DISCOVERY",
            subtitle = "Watchlist (${watchlistItems.size}) • Recent (${recentStocks.size}) • Saved Screens (${savedScreeners.size})",
            trailing = {
                Surface(
                    color = TerminalCard,
                    shape = MarketRadius.Sm,
                    border = BorderStroke(1.dp, TerminalBorder),
                    modifier = Modifier
                        .clickable { onOpenSearch() }
                        .testTag("dashboard_quick_search_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Search, contentDescription = "Search", tint = CyanRS, modifier = Modifier.size(13.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Find", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                    }
                }
            }
        )

        Spacer(modifier = Modifier.height(10.dp))

        // Watchlist or Top RS Leaders Row
        val featuredSymbols: List<Pair<String, String>> = when {
            watchlistItems.isNotEmpty() -> watchlistItems.map { it.symbol to "WATCH" }
            recentStocks.isNotEmpty() -> recentStocks.map { it.symbol to "RECENT" }
            else -> topLeaders.map { it.symbol to "RS ${it.rsScore}" }
        }

        LazyRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(featuredSymbols, key = { "${it.second}_${it.first}" }) { (symbol, badge) ->
                val stock = stockMap[symbol.uppercase()]
                val isPositive = (stock?.changePercent ?: 0.0) >= 0.0
                Row(
                    modifier = Modifier
                        .clip(MarketRadius.Md)
                        .background(TerminalCard)
                        .border(1.dp, TerminalBorder, MarketRadius.Md)
                        .clickable { onStockClick(symbol) }
                        .padding(horizontal = 10.dp, vertical = 7.dp)
                        .testTag("quick_chip_$symbol"),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = symbol,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Black,
                                fontFamily = FontFamily.Monospace,
                                color = TextPrimary
                            )
                            Spacer(modifier = Modifier.width(5.dp))
                            Text(
                                text = badge,
                                fontSize = 8.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (badge == "WATCH") AmberGold else CyanRS
                            )
                        }
                        if (stock != null) {
                            Text(
                                text = "₹${String.format("%,.0f", stock.currentPrice)} (${if (isPositive) "+" else ""}${String.format("%.1f", stock.changePercent)}%)",
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace,
                                color = if (isPositive) BullishGreen else BearishRed
                            )
                        }
                    }
                }
            }
        }

        // Saved Screeners quick-jump row if any exist
        if (savedScreeners.isNotEmpty()) {
            Spacer(modifier = Modifier.height(8.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(savedScreeners, key = { it.id }) { saved ->
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(16.dp))
                            .background(CyanRSDark)
                            .border(1.dp, CyanRS.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
                            .clickable { onSavedScreenerClick(saved) }
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                            .testTag("quick_saved_screener_${saved.id}"),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Default.Bookmark,
                            contentDescription = null,
                            tint = CyanRS,
                            modifier = Modifier.size(12.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = saved.name,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = CyanRS,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}
