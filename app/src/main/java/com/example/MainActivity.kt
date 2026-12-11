package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.marketedge.ai.AiUiState
import com.example.marketedge.ai.GeminiResearchViewModel
import com.example.marketedge.ai.configureAppCheck
import com.example.marketedge.ui.*
import com.example.marketedge.ui.components.GlobalSearchDialog
import com.example.marketedge.ui.components.PipelineMonitorDialog
import com.example.marketedge.ui.components.TerminalHeader
import com.example.marketedge.ui.screens.*
import com.example.ui.theme.*

class MainActivity : ComponentActivity() {

    private val viewModel: MarketEdgeViewModel by viewModels()
    private val aiViewModel: GeminiResearchViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // STEP 1: Configure Firebase App Check with launch intent before any UI, ViewModels, or Firebase operations
        configureAppCheck(this, intent)

        enableEdgeToEdge()

        // STEP 2: Initialize UI
        setContent {
            val isDarkTheme by viewModel.isDarkTheme.collectAsStateWithLifecycle()

            MarketEdgeTheme(darkTheme = isDarkTheme) {
                MainTerminalApp(
                    viewModel = viewModel,
                    aiViewModel = aiViewModel,
                    isDarkTheme = isDarkTheme
                )
            }
        }
    }
}

@Composable
fun MainTerminalApp(
    viewModel: MarketEdgeViewModel,
    aiViewModel: GeminiResearchViewModel,
    isDarkTheme: Boolean
) {
    val currentTab by viewModel.currentTab.collectAsStateWithLifecycle()
    val selectedStock by viewModel.selectedStock.collectAsStateWithLifecycle()
    val isSearchOpen by viewModel.isSearchOpen.collectAsStateWithLifecycle()
    val isPipelineMonitorOpen by viewModel.isPipelineMonitorOpen.collectAsStateWithLifecycle()
    val searchQuery by viewModel.globalSearchQuery.collectAsStateWithLifecycle()
    val searchResults by viewModel.searchResults.collectAsStateWithLifecycle()
    val allStocks by viewModel.allStocks.collectAsStateWithLifecycle()

    val pulseData by viewModel.pulseData.collectAsStateWithLifecycle()
    val indices by viewModel.indices.collectAsStateWithLifecycle()
    val selectedCategory by viewModel.selectedCategory.collectAsStateWithLifecycle()

    val pipelineStatus by viewModel.pipelineStatus.collectAsStateWithLifecycle()
    val aiMarketSummaryState by viewModel.aiMarketSummaryState.collectAsStateWithLifecycle()
    val auditLogs by viewModel.auditLogs.collectAsStateWithLifecycle()
    val cachedSnapshot by viewModel.cachedSnapshot.collectAsStateWithLifecycle()

    val watchlistItems by viewModel.watchlistItems.collectAsStateWithLifecycle()
    val watchlistSymbols by viewModel.watchlistSymbols.collectAsStateWithLifecycle()
    val recentStocks by viewModel.recentStocks.collectAsStateWithLifecycle()
    val savedScreeners by viewModel.savedScreeners.collectAsStateWithLifecycle()

    val screenerStocks by viewModel.filteredScreenerStocks.collectAsStateWithLifecycle()
    val activePreset by viewModel.activePreset.collectAsStateWithLifecycle()
    val activeSort by viewModel.activeSort.collectAsStateWithLifecycle()
    val selectedSector by viewModel.selectedSector.collectAsStateWithLifecycle()
    val minRsFilter by viewModel.minRsFilter.collectAsStateWithLifecycle()
    val marketCapFilter by viewModel.marketCapFilter.collectAsStateWithLifecycle()
    val minVolumeFilter by viewModel.minVolumeFilter.collectAsStateWithLifecycle()
    val watchlistOnlyFilter by viewModel.watchlistOnlyFilter.collectAsStateWithLifecycle()

    val earningsResults by viewModel.filteredEarningsResults.collectAsStateWithLifecycle()
    val allEarningsResults by viewModel.earningsResults.collectAsStateWithLifecycle()
    val upcomingEarnings by viewModel.upcomingEarnings.collectAsStateWithLifecycle()
    val earningsFilter by viewModel.earningsFilter.collectAsStateWithLifecycle()

    val savedTheses by viewModel.savedTheses.collectAsStateWithLifecycle()
    val activeStockThesis by viewModel.activeStockThesis.collectAsStateWithLifecycle()
    val isLiveStreaming by viewModel.isLiveStreaming.collectAsStateWithLifecycle()
    val streamTick by viewModel.streamTick.collectAsStateWithLifecycle()

    val aiMessages by aiViewModel.chatMessages.collectAsStateWithLifecycle()
    val aiChatUiState by aiViewModel.chatUiState.collectAsStateWithLifecycle()
    val aiFocusedStock by aiViewModel.focusedStock.collectAsStateWithLifecycle()
    val stockBriefStates by aiViewModel.stockBriefStates.collectAsStateWithLifecycle()

    val earningsBySymbol = remember(allEarningsResults) {
        allEarningsResults.associateBy { it.symbol.uppercase() }
    }

    fun openAiForEarningsSymbol(symbol: String) {
        val stock = allStocks.firstOrNull { it.symbol.equals(symbol, ignoreCase = true) }
        aiViewModel.focusOnStock(stock)
        viewModel.selectTab(TerminalTab.AI_RESEARCH)
        val thesis = stock?.let { s -> savedTheses.firstOrNull { it.symbol.equals(s.symbol, ignoreCase = true) } }
        aiViewModel.sendChatPrompt(
            userPrompt = "Summarize $symbol's latest quarterly results, earnings surprise, management guidance, and post-earnings momentum setup.",
            pulse = pulseData,
            allStocks = allStocks,
            earnings = allEarningsResults,
            savedThesisForFocusedStock = thesis
        )
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val isDesktop = maxWidth >= 760.dp

        if (isDesktop) {
            // DESKTOP & TABLET WIDE-SCREEN LAYOUT (NavigationRail on Left)
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .background(TerminalBackground)
            ) {
                TerminalNavigationRail(
                    currentTab = currentTab,
                    isDarkTheme = isDarkTheme,
                    onTabSelected = { viewModel.selectTab(it) },
                    onToggleTheme = { viewModel.toggleTheme() },
                    onSearchClick = { viewModel.setSearchOpen(true) },
                    modifier = Modifier.fillMaxHeight()
                )

                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                ) {
                    TerminalHeader(
                        nifty50Level = pulseData.nifty50Level,
                        nifty50Change = pulseData.nifty50Change,
                        nifty50ChangePercent = pulseData.nifty50ChangePercent,
                        nifty500Level = pulseData.nifty500Level,
                        nifty500Change = pulseData.nifty500Change,
                        nifty500ChangePercent = pulseData.nifty500ChangePercent,
                        isDarkTheme = isDarkTheme,
                        isLiveStreaming = isLiveStreaming,
                        streamTick = streamTick,
                        isAiActive = currentTab == TerminalTab.AI_RESEARCH,
                        onToggleStream = { viewModel.toggleStreaming() },
                        onToggleTheme = { viewModel.toggleTheme() },
                        onAiClick = { viewModel.selectTab(TerminalTab.AI_RESEARCH) },
                        onSearchClick = { viewModel.setSearchOpen(true) },
                        onRefreshClick = { viewModel.refreshAll() }
                    )

                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(16.dp)
                    ) {
                        when (currentTab) {
                            TerminalTab.PULSE -> {
                                MarketPulseScreen(
                                    pulseData = pulseData,
                                    allStocks = allStocks,
                                    pipelineStatus = pipelineStatus,
                                    aiMarketSummaryState = aiMarketSummaryState,
                                    watchlistItems = watchlistItems,
                                    recentStocks = recentStocks,
                                    savedScreeners = savedScreeners,
                                    onStockClick = { symbol -> viewModel.openStockBySymbol(symbol) },
                                    onSectorClick = { sector -> viewModel.openSectorInScreener(sector) },
                                    onSavedScreenerClick = { saved -> viewModel.applySavedScreener(saved) },
                                    onRunPipelineSync = { viewModel.triggerManualPipelineSync() },
                                    onOpenPipelineMonitor = { viewModel.setPipelineMonitorOpen(true) },
                                    onRefreshAiSummary = { viewModel.refreshAiMarketSummary() },
                                    onOpenAiCopilot = { viewModel.selectTab(TerminalTab.AI_RESEARCH) },
                                    onOpenSearch = { viewModel.setSearchOpen(true) }
                                )
                            }

                            TerminalTab.INDICES -> {
                                IndexMatrixScreen(
                                    indices = indices,
                                    selectedCategory = selectedCategory,
                                    onCategorySelect = { viewModel.setCategoryFilter(it) }
                                )
                            }

                            TerminalTab.SCREENER -> {
                                Row(
                                    modifier = Modifier.fillMaxSize(),
                                    horizontalArrangement = Arrangement.spacedBy(16.dp)
                                ) {
                                    Box(modifier = Modifier.weight(1f)) {
                                        RsScreenerScreen(
                                            stocks = screenerStocks,
                                            activePreset = activePreset,
                                            activeSort = activeSort,
                                            selectedSector = selectedSector,
                                            minRsFilter = minRsFilter,
                                            marketCapFilter = marketCapFilter,
                                            minVolumeFilter = minVolumeFilter,
                                            watchlistOnly = watchlistOnlyFilter,
                                            watchlistSymbols = watchlistSymbols,
                                            savedScreeners = savedScreeners,
                                            onPresetSelect = { viewModel.setScreenerPreset(it) },
                                            onSortSelect = { viewModel.setScreenerSort(it) },
                                            onSectorSelect = { viewModel.setScreenerSector(it) },
                                            onMinRsChange = { viewModel.setMinRsFilter(it) },
                                            onMarketCapChange = { viewModel.setMarketCapFilter(it) },
                                            onMinVolumeChange = { viewModel.setMinVolumeFilter(it) },
                                            onWatchlistOnlyChange = { viewModel.setWatchlistOnlyFilter(it) },
                                            onResetAllFilters = { viewModel.resetScreenerFilters() },
                                            onSaveScreener = { name -> viewModel.saveCurrentScreener(name) },
                                            onApplySavedScreener = { saved -> viewModel.applySavedScreener(saved) },
                                            onDeleteSavedScreener = { id -> viewModel.deleteSavedScreener(id) },
                                            onToggleWatchlist = { stock -> viewModel.toggleWatchlist(stock) },
                                            onStockClick = { stock -> viewModel.openStockDetail(stock) }
                                        )
                                    }

                                    val previewStock = selectedStock ?: screenerStocks.firstOrNull()
                                    if (previewStock != null) {
                                        Box(
                                            modifier = Modifier
                                                .weight(1.2f)
                                                .fillMaxHeight()
                                                .clip(RoundedCornerShape(12.dp))
                                                .border(1.dp, TerminalBorder, RoundedCornerShape(12.dp))
                                        ) {
                                            StockDetailScreen(
                                                stock = previewStock,
                                                savedThesis = activeStockThesis,
                                                latestEarnings = earningsBySymbol[previewStock.symbol.uppercase()],
                                                isWatchlisted = previewStock.symbol.uppercase() in watchlistSymbols,
                                                onToggleWatchlist = { viewModel.toggleWatchlist(previewStock) },
                                                aiBriefState = stockBriefStates[previewStock.symbol] ?: AiUiState.Idle,
                                                onGenerateAiBrief = {
                                                    aiViewModel.generateStockBrief(previewStock, activeStockThesis)
                                                },
                                                onAskAiAboutStock = {
                                                    aiViewModel.focusOnStock(previewStock)
                                                    viewModel.selectTab(TerminalTab.AI_RESEARCH)
                                                },
                                                onSaveThesis = { thesis, catalysts, target, risks ->
                                                    viewModel.saveThesis(
                                                        symbol = previewStock.symbol,
                                                        companyName = previewStock.name,
                                                        thesisText = thesis,
                                                        catalysts = catalysts,
                                                        targetValuation = target,
                                                        riskFactors = risks
                                                    )
                                                },
                                                onBack = { viewModel.closeStockDetail() }
                                            )
                                        }
                                    }
                                }
                            }

                            TerminalTab.EARNINGS -> {
                                EarningsRadarScreen(
                                    upcomingEarnings = upcomingEarnings,
                                    results = earningsResults,
                                    activeFilter = earningsFilter,
                                    onFilterSelect = { viewModel.setEarningsFilter(it) },
                                    onStockClick = { symbol -> viewModel.openStockBySymbol(symbol) },
                                    onAskAiAboutEarnings = ::openAiForEarningsSymbol
                                )
                            }

                            TerminalTab.SAVED_NOTES -> {
                                SavedThesesScreen(
                                    theses = savedTheses,
                                    onSelectStock = { symbol -> viewModel.openStockBySymbol(symbol) },
                                    onDeleteThesis = { symbol -> viewModel.deleteThesis(symbol) }
                                )
                            }

                            TerminalTab.AI_RESEARCH -> {
                                val focusedThesis = aiFocusedStock?.let { focus ->
                                    savedTheses.firstOrNull { it.symbol.equals(focus.symbol, ignoreCase = true) }
                                }
                                AiResearchScreen(
                                    messages = aiMessages,
                                    uiState = aiChatUiState,
                                    focusedStock = aiFocusedStock,
                                    onClearFocusStock = { aiViewModel.focusOnStock(null) },
                                    onSendPrompt = { prompt ->
                                        aiViewModel.sendChatPrompt(
                                            userPrompt = prompt,
                                            pulse = pulseData,
                                            allStocks = allStocks,
                                            earnings = allEarningsResults,
                                            savedThesisForFocusedStock = focusedThesis
                                        )
                                    },
                                    onCancelGeneration = { aiViewModel.cancelActiveChat() },
                                    onClearChat = { aiViewModel.clearChat() }
                                )
                            }

                            TerminalTab.WEB_TERMINAL -> {
                                WebTerminalScreen()
                            }
                        }
                    }
                }
            }
        } else {
            // MOBILE COMPACT LAYOUT (Bottom Navigation Bar)
            Scaffold(
                modifier = Modifier.fillMaxSize(),
                containerColor = TerminalBackground,
                contentWindowInsets = WindowInsets.safeDrawing,
                topBar = {
                    if (selectedStock == null) {
                        TerminalHeader(
                            nifty50Level = pulseData.nifty50Level,
                            nifty50Change = pulseData.nifty50Change,
                            nifty50ChangePercent = pulseData.nifty50ChangePercent,
                            nifty500Level = pulseData.nifty500Level,
                            nifty500Change = pulseData.nifty500Change,
                            nifty500ChangePercent = pulseData.nifty500ChangePercent,
                            isDarkTheme = isDarkTheme,
                            isLiveStreaming = isLiveStreaming,
                            streamTick = streamTick,
                            isAiActive = currentTab == TerminalTab.AI_RESEARCH,
                            onToggleStream = { viewModel.toggleStreaming() },
                            onToggleTheme = { viewModel.toggleTheme() },
                            onAiClick = { viewModel.selectTab(TerminalTab.AI_RESEARCH) },
                            onSearchClick = { viewModel.setSearchOpen(true) },
                            onRefreshClick = { viewModel.refreshAll() }
                        )
                    }
                },
                bottomBar = {
                    if (selectedStock == null) {
                        TerminalBottomNavBar(
                            currentTab = currentTab,
                            onTabSelected = { viewModel.selectTab(it) }
                        )
                    }
                }
            ) { innerPadding ->
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(innerPadding)
                ) {
                    if (selectedStock != null) {
                        val currentStock = selectedStock!!
                        StockDetailScreen(
                            stock = currentStock,
                            savedThesis = activeStockThesis,
                            latestEarnings = earningsBySymbol[currentStock.symbol.uppercase()],
                            isWatchlisted = currentStock.symbol.uppercase() in watchlistSymbols,
                            onToggleWatchlist = { viewModel.toggleWatchlist(currentStock) },
                            aiBriefState = stockBriefStates[currentStock.symbol] ?: AiUiState.Idle,
                            onGenerateAiBrief = {
                                aiViewModel.generateStockBrief(currentStock, activeStockThesis)
                            },
                            onAskAiAboutStock = {
                                aiViewModel.focusOnStock(currentStock)
                                viewModel.selectTab(TerminalTab.AI_RESEARCH)
                            },
                            onSaveThesis = { thesis, catalysts, target, risks ->
                                viewModel.saveThesis(
                                    symbol = currentStock.symbol,
                                    companyName = currentStock.name,
                                    thesisText = thesis,
                                    catalysts = catalysts,
                                    targetValuation = target,
                                    riskFactors = risks
                                )
                            },
                            onBack = { viewModel.closeStockDetail() }
                        )
                    } else {
                        when (currentTab) {
                            TerminalTab.PULSE -> {
                                MarketPulseScreen(
                                    pulseData = pulseData,
                                    allStocks = allStocks,
                                    pipelineStatus = pipelineStatus,
                                    aiMarketSummaryState = aiMarketSummaryState,
                                    watchlistItems = watchlistItems,
                                    recentStocks = recentStocks,
                                    savedScreeners = savedScreeners,
                                    onStockClick = { symbol -> viewModel.openStockBySymbol(symbol) },
                                    onSectorClick = { sector -> viewModel.openSectorInScreener(sector) },
                                    onSavedScreenerClick = { saved -> viewModel.applySavedScreener(saved) },
                                    onRunPipelineSync = { viewModel.triggerManualPipelineSync() },
                                    onOpenPipelineMonitor = { viewModel.setPipelineMonitorOpen(true) },
                                    onRefreshAiSummary = { viewModel.refreshAiMarketSummary() },
                                    onOpenAiCopilot = { viewModel.selectTab(TerminalTab.AI_RESEARCH) },
                                    onOpenSearch = { viewModel.setSearchOpen(true) }
                                )
                            }

                            TerminalTab.INDICES -> {
                                IndexMatrixScreen(
                                    indices = indices,
                                    selectedCategory = selectedCategory,
                                    onCategorySelect = { viewModel.setCategoryFilter(it) }
                                )
                            }

                            TerminalTab.SCREENER -> {
                                RsScreenerScreen(
                                    stocks = screenerStocks,
                                    activePreset = activePreset,
                                    activeSort = activeSort,
                                    selectedSector = selectedSector,
                                    minRsFilter = minRsFilter,
                                    marketCapFilter = marketCapFilter,
                                    minVolumeFilter = minVolumeFilter,
                                    watchlistOnly = watchlistOnlyFilter,
                                    watchlistSymbols = watchlistSymbols,
                                    savedScreeners = savedScreeners,
                                    onPresetSelect = { viewModel.setScreenerPreset(it) },
                                    onSortSelect = { viewModel.setScreenerSort(it) },
                                    onSectorSelect = { viewModel.setScreenerSector(it) },
                                    onMinRsChange = { viewModel.setMinRsFilter(it) },
                                    onMarketCapChange = { viewModel.setMarketCapFilter(it) },
                                    onMinVolumeChange = { viewModel.setMinVolumeFilter(it) },
                                    onWatchlistOnlyChange = { viewModel.setWatchlistOnlyFilter(it) },
                                    onResetAllFilters = { viewModel.resetScreenerFilters() },
                                    onSaveScreener = { name -> viewModel.saveCurrentScreener(name) },
                                    onApplySavedScreener = { saved -> viewModel.applySavedScreener(saved) },
                                    onDeleteSavedScreener = { id -> viewModel.deleteSavedScreener(id) },
                                    onToggleWatchlist = { stock -> viewModel.toggleWatchlist(stock) },
                                    onStockClick = { stock -> viewModel.openStockDetail(stock) }
                                )
                            }

                            TerminalTab.EARNINGS -> {
                                EarningsRadarScreen(
                                    upcomingEarnings = upcomingEarnings,
                                    results = earningsResults,
                                    activeFilter = earningsFilter,
                                    onFilterSelect = { viewModel.setEarningsFilter(it) },
                                    onStockClick = { symbol -> viewModel.openStockBySymbol(symbol) },
                                    onAskAiAboutEarnings = ::openAiForEarningsSymbol
                                )
                            }

                            TerminalTab.SAVED_NOTES -> {
                                SavedThesesScreen(
                                    theses = savedTheses,
                                    onSelectStock = { symbol -> viewModel.openStockBySymbol(symbol) },
                                    onDeleteThesis = { symbol -> viewModel.deleteThesis(symbol) }
                                )
                            }

                            TerminalTab.AI_RESEARCH -> {
                                BackHandler { viewModel.selectTab(TerminalTab.PULSE) }
                                val focusedThesis = aiFocusedStock?.let { focus ->
                                    savedTheses.firstOrNull { it.symbol.equals(focus.symbol, ignoreCase = true) }
                                }
                                AiResearchScreen(
                                    messages = aiMessages,
                                    uiState = aiChatUiState,
                                    focusedStock = aiFocusedStock,
                                    onClearFocusStock = { aiViewModel.focusOnStock(null) },
                                    onSendPrompt = { prompt ->
                                        aiViewModel.sendChatPrompt(
                                            userPrompt = prompt,
                                            pulse = pulseData,
                                            allStocks = allStocks,
                                            earnings = allEarningsResults,
                                            savedThesisForFocusedStock = focusedThesis
                                        )
                                    },
                                    onCancelGeneration = { aiViewModel.cancelActiveChat() },
                                    onClearChat = { aiViewModel.clearChat() }
                                )
                            }

                            TerminalTab.WEB_TERMINAL -> {
                                WebTerminalScreen()
                            }
                        }
                    }
                }
            }
        }

        // Fast Discovery & Global Search Dialog
        if (isSearchOpen) {
            GlobalSearchDialog(
                query = searchQuery,
                results = searchResults,
                allStocks = allStocks,
                watchlistSymbols = watchlistSymbols,
                recentStocks = recentStocks,
                savedScreeners = savedScreeners,
                onQueryChange = { viewModel.updateSearchQuery(it) },
                onStockSelect = { stock -> viewModel.openStockDetail(stock) },
                onToggleWatchlist = { stock -> viewModel.toggleWatchlist(stock) },
                onApplySavedScreener = { saved -> viewModel.applySavedScreener(saved) },
                onDismiss = { viewModel.setSearchOpen(false) }
            )
        }

        // Automated Pipeline, Validation & Audit Monitor Dialog
        if (isPipelineMonitorOpen) {
            PipelineMonitorDialog(
                status = pipelineStatus,
                cachedSnapshot = cachedSnapshot,
                auditLogs = auditLogs,
                onSelectSchedule = { viewModel.setCronSchedule(it) },
                onToggleCron = { viewModel.setCronEnabled(it) },
                onToggleAutoAi = { viewModel.setAutoAiSummaryEnabled(it) },
                onRunNow = { viewModel.triggerManualPipelineSync(simulateFailure = false) },
                onSimulateFailover = { viewModel.triggerManualPipelineSync(simulateFailure = true) },
                onClearLogs = { viewModel.clearAuditLogs() },
                onDismiss = { viewModel.setPipelineMonitorOpen(false) }
            )
        }
    }
}

@Composable
fun TerminalNavigationRail(
    currentTab: TerminalTab,
    isDarkTheme: Boolean,
    onTabSelected: (TerminalTab) -> Unit,
    onToggleTheme: () -> Unit,
    onSearchClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    NavigationRail(
        modifier = modifier
            .width(80.dp)
            .border(1.dp, TerminalBorder),
        containerColor = TerminalSurface,
        header = {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.padding(top = 12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(BullishGreen),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.TrendingUp,
                        contentDescription = "MarketEdge",
                        tint = TerminalSurface,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "EDGE",
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 1.sp,
                    color = TextPrimary
                )
            }
        }
    ) {
        val items = listOf(
            Triple(TerminalTab.PULSE, Icons.Default.TrendingUp, "Pulse"),
            Triple(TerminalTab.INDICES, Icons.Default.GridView, "Indices"),
            Triple(TerminalTab.SCREENER, Icons.Default.QueryStats, "Screener"),
            Triple(TerminalTab.EARNINGS, Icons.Default.Assessment, "Earnings"),
            Triple(TerminalTab.SAVED_NOTES, Icons.Default.Bookmarks, "Theses"),
            Triple(TerminalTab.AI_RESEARCH, Icons.Default.AutoAwesome, "AI"),
            Triple(TerminalTab.WEB_TERMINAL, Icons.Default.Language, "Web")
        )

        Spacer(modifier = Modifier.height(16.dp))

        items.forEach { (tab, icon, label) ->
            val isSelected = currentTab == tab
            NavigationRailItem(
                selected = isSelected,
                onClick = { onTabSelected(tab) },
                icon = {
                    Icon(
                        imageVector = icon,
                        contentDescription = label,
                        tint = if (isSelected) CyanRS else TextSecondary,
                        modifier = Modifier.size(20.dp)
                    )
                },
                label = {
                    Text(
                        text = label,
                        fontSize = 9.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                        color = if (isSelected) CyanRS else TextSecondary
                    )
                },
                colors = NavigationRailItemDefaults.colors(
                    indicatorColor = CyanRSDark,
                    selectedIconColor = CyanRS,
                    unselectedIconColor = TextSecondary
                ),
                modifier = Modifier.testTag("nav_rail_${tab.name}")
            )
        }

        Spacer(modifier = Modifier.weight(1f))

        IconButton(
            onClick = onToggleTheme,
            modifier = Modifier
                .padding(bottom = 16.dp)
                .size(40.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(TerminalCard)
                .testTag("rail_theme_toggle_button")
        ) {
            Icon(
                imageVector = if (isDarkTheme) Icons.Default.LightMode else Icons.Default.DarkMode,
                contentDescription = "Toggle theme",
                tint = AmberGold,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

@Composable
fun TerminalBottomNavBar(
    currentTab: TerminalTab,
    onTabSelected: (TerminalTab) -> Unit,
    modifier: Modifier = Modifier
) {
    NavigationBar(
        modifier = modifier
            .fillMaxWidth()
            .border(1.dp, TerminalBorder),
        containerColor = TerminalSurface,
        tonalElevation = 8.dp
    ) {
        val items = listOf(
            Triple(TerminalTab.PULSE, Icons.Default.TrendingUp, "Pulse"),
            Triple(TerminalTab.INDICES, Icons.Default.GridView, "Indices"),
            Triple(TerminalTab.SCREENER, Icons.Default.QueryStats, "Screener"),
            Triple(TerminalTab.EARNINGS, Icons.Default.Assessment, "Earnings"),
            Triple(TerminalTab.SAVED_NOTES, Icons.Default.Bookmarks, "Theses"),
            Triple(TerminalTab.WEB_TERMINAL, Icons.Default.Language, "Web")
        )

        items.forEach { (tab, icon, label) ->
            val isSelected = currentTab == tab
            NavigationBarItem(
                selected = isSelected,
                onClick = { onTabSelected(tab) },
                icon = {
                    Icon(
                        imageVector = icon,
                        contentDescription = label,
                        tint = if (isSelected) CyanRS else TextSecondary,
                        modifier = Modifier.size(20.dp)
                    )
                },
                label = {
                    Text(
                        text = label,
                        fontSize = 10.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                        color = if (isSelected) CyanRS else TextSecondary
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    indicatorColor = CyanRSDark,
                    selectedIconColor = CyanRS,
                    unselectedIconColor = TextSecondary
                ),
                modifier = Modifier.testTag("nav_tab_${tab.name}")
            )
        }
    }
}
