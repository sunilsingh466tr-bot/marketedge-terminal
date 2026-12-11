package com.example.marketedge.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.marketedge.data.local.RecentStockEntity
import com.example.marketedge.data.local.SavedScreenerEntity
import com.example.marketedge.model.ScreenerStock
import com.example.ui.theme.*

private enum class SearchDiscoveryTab(val label: String) {
    ALL("All"),
    WATCHLIST("Watchlist"),
    RECENT("Recent"),
    LEADERS("RS ≥ 95")
}

@Composable
fun GlobalSearchDialog(
    query: String,
    results: List<ScreenerStock>,
    allStocks: List<ScreenerStock>,
    watchlistSymbols: Set<String>,
    recentStocks: List<RecentStockEntity>,
    savedScreeners: List<SavedScreenerEntity>,
    onQueryChange: (String) -> Unit,
    onStockSelect: (ScreenerStock) -> Unit,
    onToggleWatchlist: (ScreenerStock) -> Unit,
    onApplySavedScreener: (SavedScreenerEntity) -> Unit,
    onDismiss: () -> Unit
) {
    var activeTab by remember { mutableStateOf(SearchDiscoveryTab.ALL) }
    val stockLookup = remember(allStocks) { allStocks.associateBy { it.symbol.uppercase() } }

    val displayList = remember(query, results, allStocks, activeTab, watchlistSymbols, recentStocks) {
        if (query.isNotBlank()) {
            results
        } else {
            when (activeTab) {
                SearchDiscoveryTab.ALL -> allStocks.sortedByDescending { it.rsScore }.take(12)
                SearchDiscoveryTab.WATCHLIST -> allStocks.filter { it.symbol.uppercase() in watchlistSymbols }
                SearchDiscoveryTab.RECENT -> recentStocks.mapNotNull { stockLookup[it.symbol.uppercase()] }
                SearchDiscoveryTab.LEADERS -> allStocks.filter { it.rsScore >= 95 }.sortedByDescending { it.rsScore }
            }
        }
    }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .clip(MarketRadius.Lg)
                .border(1.dp, CyanRS.copy(alpha = 0.5f), MarketRadius.Lg),
            color = TerminalSurface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp)
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "FAST STOCK DISCOVERY",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Black,
                            color = TextPrimary
                        )
                        Text(
                            text = "Ticker, sector, pattern, watchlist & saved screens",
                            fontSize = 10.sp,
                            color = TextSecondary
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .size(36.dp)
                            .testTag("global_search_close")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close search",
                            tint = TextSecondary,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                // Search Input Field
                OutlinedTextField(
                    value = query,
                    onValueChange = onQueryChange,
                    leadingIcon = {
                        Icon(Icons.Default.Search, contentDescription = null, tint = CyanRS)
                    },
                    trailingIcon = {
                        if (query.isNotEmpty()) {
                            IconButton(onClick = { onQueryChange("") }) {
                                Icon(Icons.Default.Close, contentDescription = "Clear", tint = TextSecondary, modifier = Modifier.size(16.dp))
                            }
                        }
                    },
                    placeholder = { Text("Search ticker, company, sector or pattern…", fontSize = 12.sp, color = TextTertiary) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("global_search_input"),
                    singleLine = true,
                    shape = MarketRadius.Md,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = CyanRS,
                        unfocusedBorderColor = TerminalBorder,
                        focusedContainerColor = TerminalCard,
                        unfocusedContainerColor = TerminalCard,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    )
                )

                // Quick Discovery Tabs when query is blank
                if (query.isBlank()) {
                    Spacer(modifier = Modifier.height(10.dp))
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(SearchDiscoveryTab.values()) { tab ->
                            val selected = activeTab == tab
                            val labelWithCount = when (tab) {
                                SearchDiscoveryTab.WATCHLIST -> "${tab.label} (${watchlistSymbols.size})"
                                SearchDiscoveryTab.RECENT -> "${tab.label} (${recentStocks.size})"
                                else -> tab.label
                            }
                            Box(
                                modifier = Modifier
                                    .clip(MarketRadius.Pill)
                                    .background(if (selected) CyanRSDark else TerminalCard)
                                    .border(1.dp, if (selected) CyanRS else TerminalBorder, MarketRadius.Pill)
                                    .clickable { activeTab = tab }
                                    .padding(horizontal = 10.dp, vertical = 5.dp)
                                    .testTag("search_tab_${tab.name}")
                            ) {
                                Text(
                                    text = labelWithCount,
                                    fontSize = 10.sp,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
                                    color = if (selected) CyanRS else TextSecondary
                                )
                            }
                        }
                    }

                    // Saved Screeners Quick Access
                    if (savedScreeners.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(8.dp))
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            items(savedScreeners, key = { it.id }) { saved ->
                                Row(
                                    modifier = Modifier
                                        .clip(MarketRadius.Sm)
                                        .background(TerminalCardElevated)
                                        .border(1.dp, CyanRS.copy(alpha = 0.3f), MarketRadius.Sm)
                                        .clickable { onApplySavedScreener(saved) }
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                        .testTag("search_saved_screener_${saved.id}"),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.Default.Bookmark, contentDescription = null, tint = CyanRS, modifier = Modifier.size(11.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(saved.name, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = CyanRS)
                                }
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                Text(
                    text = if (query.isBlank()) "${activeTab.label} (${displayList.size})" else "Matches (${displayList.size})",
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextSecondary
                )

                Spacer(modifier = Modifier.height(6.dp))

                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 320.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (displayList.isEmpty()) {
                        item {
                            TerminalEmptyState(
                                icon = when {
                                    query.isNotBlank() -> Icons.Default.SearchOff
                                    activeTab == SearchDiscoveryTab.WATCHLIST -> Icons.Default.StarBorder
                                    activeTab == SearchDiscoveryTab.RECENT -> Icons.Default.History
                                    else -> Icons.Default.SearchOff
                                },
                                title = when {
                                    query.isNotBlank() -> "No matches for \"$query\""
                                    activeTab == SearchDiscoveryTab.WATCHLIST -> "Your watchlist is empty"
                                    activeTab == SearchDiscoveryTab.RECENT -> "No recently viewed stocks"
                                    else -> "No stocks available"
                                },
                                subtitle = when {
                                    query.isNotBlank() -> "Try searching by NSE ticker (e.g. DIXON, BEL), sector name, or chart pattern."
                                    activeTab == SearchDiscoveryTab.WATCHLIST -> "Tap the star on any stock card to pin high-conviction ideas here."
                                    activeTab == SearchDiscoveryTab.RECENT -> "Stocks you inspect across Pulse, Screener, or Earnings will appear here."
                                    else -> "Switch tabs to browse top RS leaders."
                                },
                                accentColor = if (activeTab == SearchDiscoveryTab.WATCHLIST) AmberGold else CyanRS,
                                primaryActionLabel = if (query.isNotBlank()) "Clear Search" else "Browse RS ≥ 95",
                                onPrimaryAction = {
                                    if (query.isNotBlank()) onQueryChange("")
                                    else activeTab = SearchDiscoveryTab.LEADERS
                                }
                            )
                        }
                    } else {
                        items(displayList, key = { it.symbol }) { stock ->
                            SearchStockRow(
                                stock = stock,
                                isWatchlisted = stock.symbol.uppercase() in watchlistSymbols,
                                onToggleWatchlist = { onToggleWatchlist(stock) },
                                onClick = { onStockSelect(stock) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SearchStockRow(
    stock: ScreenerStock,
    isWatchlisted: Boolean,
    onToggleWatchlist: () -> Unit,
    onClick: () -> Unit
) {
    val isPositive = stock.changePercent >= 0

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(MarketRadius.Md)
            .background(TerminalCard)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 8.dp)
            .testTag("search_row_${stock.symbol}"),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        IconButton(
            onClick = onToggleWatchlist,
            modifier = Modifier
                .size(30.dp)
                .testTag("search_watchlist_${stock.symbol}")
        ) {
            Icon(
                imageVector = if (isWatchlisted) Icons.Default.Star else Icons.Default.StarBorder,
                contentDescription = if (isWatchlisted) "Remove from watchlist" else "Add to watchlist",
                tint = if (isWatchlisted) AmberGold else TextTertiary,
                modifier = Modifier.size(17.dp)
            )
        }

        Spacer(modifier = Modifier.width(6.dp))

        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = stock.symbol,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Black,
                    fontFamily = FontFamily.Monospace,
                    color = TextPrimary
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = stock.sector,
                    fontSize = 9.sp,
                    color = CyanRS,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Text(
                text = stock.name,
                fontSize = 10.sp,
                color = TextSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            RsScoreBadge(rsScore = stock.rsScore)
            Spacer(modifier = Modifier.width(8.dp))
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    text = "₹${String.format("%,.1f", stock.currentPrice)}",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = TextPrimary
                )
                Text(
                    text = "${if (isPositive) "+" else ""}${String.format("%.1f", stock.changePercent)}%",
                    fontSize = 10.sp,
                    fontFamily = FontFamily.Monospace,
                    color = if (isPositive) BullishGreen else BearishRed
                )
            }
        }
    }
}
