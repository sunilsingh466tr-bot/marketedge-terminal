package com.example

import android.os.Bundle
import android.view.KeyEvent
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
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
import com.example.marketedge.ui.components.DashboardCustomizeDialog
import com.example.marketedge.ui.components.GlobalSearchDialog
import com.example.marketedge.ui.components.KeyboardShortcutsDialog
import com.example.marketedge.ui.components.PipelineMonitorDialog
import com.example.marketedge.ui.components.ShortcutCommandItem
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

    /**
     * Global hardware keyboard shortcuts for Bloomberg-style fast terminal navigation.
     * Supports Ctrl/Cmd+K, /, 1-6, T (Theme), R (Refresh), W (Widgets), L (Live), ? (Help), and Esc.
     */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN) {
            val isCtrlOrMeta = event.isCtrlPressed || event.isMetaPressed

            // Always allow Esc to close dialogs or step back from Stock Detail
            if (event.keyCode == KeyEvent.KEYCODE_ESCAPE) {
                if (viewModel.dismissActiveOverlaysOrBack()) return true
            }

            // Always allow Ctrl+K / Cmd+K for instant Global Stock Search
            if (isCtrlOrMeta && event.keyCode == KeyEvent.KEYCODE_K) {
                viewModel.setSearchOpen(true)
                return true
            }

            // Avoid hijacking single-letter keys when Search or AI chat text input is active
            val isTypingContext = viewModel.isSearchOpen.value ||
                viewModel.currentTab.value == TerminalTab.AI_RESEARCH ||
                viewModel.selectedStock.value != null

            if (!isTypingContext && !isCtrlOrMeta && !event.isAltPressed) {
                val handled = when (event.keyCode) {
                    KeyEvent.KEYCODE_SLASH -> {
                        if (event.isShiftPressed) {
                            viewModel.setShortcutsDialogOpen(true)
                        } else {
                            viewModel.setSearchOpen(true)
                        }
                        true
                    }
                    KeyEvent.KEYCODE_1 -> {
                        viewModel.selectTab(TerminalTab.PULSE); true
                    }
                    KeyEvent.KEYCODE_2 -> {
                        viewModel.selectTab(TerminalTab.INDICES); true
                    }
                    KeyEvent.KEYCODE_3 -> {
                        viewModel.selectTab(TerminalTab.SCREENER); true
                    }
                    KeyEvent.KEYCODE_4 -> {
                        viewModel.selectTab(TerminalTab.EARNINGS); true
                    }
                    KeyEvent.KEYCODE_5 -> {
                        viewModel.selectTab(TerminalTab.SAVED_NOTES); true
                    }
                    KeyEvent.KEYCODE_6 -> {
                        viewModel.selectTab(TerminalTab.AI_RESEARCH); true
                    }
                    KeyEvent.KEYCODE_T -> {
                        viewModel.toggleTheme(); true
                    }
                    KeyEvent.KEYCODE_R -> {
                        viewModel.refreshAll(); true
                    }
                    KeyEvent.KEYCODE_W -> {
                        viewModel.setCustomizeDashboardOpen(true); true
                    }
                    KeyEvent.KEYCODE_L -> {
                        viewModel.toggleStreaming(); true
                    }
                    else -> false
                }
                if (handled) return true
            }
        }
        return super.dispatchKeyEvent(event)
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
    val isCustomizeDashboardOpen by viewModel.isCustomizeDashboardOpen.collectAsStateWithLifecycle()
    val isShortcutsDialogOpen by viewModel.isShortcutsDialogOpen.collectAsStateWithLifecycle()
    val searchQuery by viewModel.globalSearchQuery.collectAsStateWithLifecycle()
    val searchResults by viewModel.searchResults.collectAsStateWithLifecycle()
    val allStocks by viewModel.allStocks.collectAsStateWithLifecycle()

    val pulseData by viewModel.pulseData.collectAsStateWithLifecycle()
    val morningBriefing by viewModel.morningBriefing.collectAsStateWithLifecycle()
    val briefingAiState by viewModel.briefingAiState.collectAsStateWithLifecycle()
    val dashboardWidgets by viewModel.dashboardWidgets.collectAsStateWithLifecycle()
    val isDashboardRefreshing by viewModel.isDashboardRefreshing.collectAsStateWithLifecycle()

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

    val shortcutCommands = remember(isDarkTheme, isLiveStreaming) {
        listOf(
            ShortcutCommandItem("/  or  Ctrl+K", "Global Stock Search", "Jump to any ticker, sector, watchlist or saved screen") {
                viewModel.setSearchOpen(true)
            },
            ShortcutCommandItem("W", "Customize Dashboard Widgets", "Show, hide, or reorder homepage modules") {
                viewModel.setCustomizeDashboardOpen(true)
            },
            ShortcutCommandItem("T", if (isDarkTheme) "Switch to Light Mode" else "Switch to Dark Mode", "Instant appearance toggle (persisted)") {
                viewModel.toggleTheme()
            },
            ShortcutCommandItem("R", "Sync Pipeline & Morning Briefing", "Validate market feed and refresh AI desk note") {
                viewModel.refreshAll()
            },
            ShortcutCommandItem("L", if (isLiveStreaming) "Pause Live Ticker" else "Start 1s Live Ticker", "Toggle real-time Nifty index stream") {
                viewModel.toggleStreaming()
            },
            ShortcutCommandItem("1", "Go to Home Pulse & Briefing", "Bloomberg-style morning desk & breadth") {
                viewModel.selectTab(TerminalTab.PULSE)
            },
            ShortcutCommandItem("2", "Go to Index Matrix", "Broad market & sectoral index sparklines") {
                viewModel.selectTab(TerminalTab.INDICES)
            },
            ShortcutCommandItem("3", "Go to RS Screener", "Nifty 500 Relative Strength leaders & heatmap") {
                viewModel.selectTab(TerminalTab.SCREENER)
            },
            ShortcutCommandItem("4", "Go to Earnings Radar", "Weekly calendar & quarterly beat/miss verdicts") {
                viewModel.selectTab(TerminalTab.EARNINGS)
            },
            ShortcutCommandItem("5", "Go to My Theses", "Saved conviction notes & valuation targets") {
                viewModel.selectTab(TerminalTab.SAVED_NOTES)
            },
            ShortcutCommandItem("6", "Go to AI Research Copilot", "Ask Gemini grounded in live MarketEdge telemetry") {
                viewModel.selectTab(TerminalTab.AI_RESEARCH)
            }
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
                    onOpenShortcuts = { viewModel.setShortcutsDialogOpen(true) },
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
                        AnimatedContent(
                            targetState = currentTab,
                            transitionSpec = {
                                val forward = targetState.ordinal >= initialState.ordinal
                                val enterSlide = slideInHorizontally(
                                    animationSpec = tween(240, easing = FastOutSlowInEasing),
                                    initialOffsetX = { if (forward) it / 8 else -it / 8 }
                                ) + fadeIn(tween(220))
                                val exitSlide = slideOutHorizontally(
                                    animationSpec = tween(180, easing = FastOutSlowInEasing),
                                    targetOffsetX = { if (forward) -it / 10 else it / 10 }
                                ) + fadeOut(tween(160))
                                enterSlide togetherWith exitSlide using SizeTransform(clip = false)
                            },
                            label = "desktop_tab_transition"
                        ) { targetTab ->
                            when (targetTab) {
                                TerminalTab.PULSE -> {
                                    MarketPulseScreen(
                                        pulseData = pulseData,
                                        allStocks = allStocks,
                                        morningBriefing = morningBriefing,
                                        briefingAiState = briefingAiState,
                                        dashboardWidgets = dashboardWidgets,
                                        isLoadingSkeleton = isDashboardRefreshing,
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
                                        onRefreshBriefing = { viewModel.refreshMorningBriefing() },
                                        onRefreshAiSummary = { viewModel.refreshAiMarketSummary() },
                                        onOpenEarningsTab = { viewModel.selectTab(TerminalTab.EARNINGS) },
                                        onOpenAiCopilot = { viewModel.selectTab(TerminalTab.AI_RESEARCH) },
                                        onOpenSearch = { viewModel.setSearchOpen(true) },
                                        onOpenCustomizeDashboard = { viewModel.setCustomizeDashboardOpen(true) },
                                        onOpenKeyboardShortcuts = { viewModel.setShortcutsDialogOpen(true) },
                                        onResetDefaultWidgets = { viewModel.resetDashboardWidgets() }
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
                                        onDeleteThesis = { symbol -> viewModel.deleteThesis(symbol) },
                                        onExploreScreener = { viewModel.selectTab(TerminalTab.SCREENER) },
                                        onOpenSearch = { viewModel.setSearchOpen(true) }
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
            }
        } else {
            // MOBILE COMPACT LAYOUT (Bottom Navigation Bar + Smooth Page & Detail Transitions)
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
                    AnimatedContent(
                        targetState = selectedStock,
                        transitionSpec = {
                            if (targetState != null) {
                                (slideInVertically(tween(260, easing = FastOutSlowInEasing)) { it / 6 } + fadeIn(tween(220))) togetherWith
                                    fadeOut(tween(150))
                            } else {
                                fadeIn(tween(200)) togetherWith
                                    (slideOutVertically(tween(220, easing = FastOutSlowInEasing)) { it / 8 } + fadeOut(tween(180)))
                            }
                        },
                        label = "mobile_detail_transition"
                    ) { activeStock ->
                        if (activeStock != null) {
                            StockDetailScreen(
                                stock = activeStock,
                                savedThesis = activeStockThesis,
                                latestEarnings = earningsBySymbol[activeStock.symbol.uppercase()],
                                isWatchlisted = activeStock.symbol.uppercase() in watchlistSymbols,
                                onToggleWatchlist = { viewModel.toggleWatchlist(activeStock) },
                                aiBriefState = stockBriefStates[activeStock.symbol] ?: AiUiState.Idle,
                                onGenerateAiBrief = {
                                    aiViewModel.generateStockBrief(activeStock, activeStockThesis)
                                },
                                onAskAiAboutStock = {
                                    aiViewModel.focusOnStock(activeStock)
                                    viewModel.selectTab(TerminalTab.AI_RESEARCH)
                                },
                                onSaveThesis = { thesis, catalysts, target, risks ->
                                    viewModel.saveThesis(
                                        symbol = activeStock.symbol,
                                        companyName = activeStock.name,
                                        thesisText = thesis,
                                        catalysts = catalysts,
                                        targetValuation = target,
                                        riskFactors = risks
                                    )
                                },
                                onBack = { viewModel.closeStockDetail() }
                            )
                        } else {
                            AnimatedContent(
                                targetState = currentTab,
                                transitionSpec = {
                                    val forward = targetState.ordinal >= initialState.ordinal
                                    val enterSlide = slideInHorizontally(
                                        animationSpec = tween(240, easing = FastOutSlowInEasing),
                                        initialOffsetX = { if (forward) it / 8 else -it / 8 }
                                    ) + fadeIn(tween(210))
                                    val exitSlide = slideOutHorizontally(
                                        animationSpec = tween(180, easing = FastOutSlowInEasing),
                                        targetOffsetX = { if (forward) -it / 10 else it / 10 }
                                    ) + fadeOut(tween(160))
                                    enterSlide togetherWith exitSlide using SizeTransform(clip = false)
                                },
                                label = "mobile_tab_transition"
                            ) { targetTab ->
                                when (targetTab) {
                                    TerminalTab.PULSE -> {
                                        MarketPulseScreen(
                                            pulseData = pulseData,
                                            allStocks = allStocks,
                                            morningBriefing = morningBriefing,
                                            briefingAiState = briefingAiState,
                                            dashboardWidgets = dashboardWidgets,
                                            isLoadingSkeleton = isDashboardRefreshing,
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
                                            onRefreshBriefing = { viewModel.refreshMorningBriefing() },
                                            onRefreshAiSummary = { viewModel.refreshAiMarketSummary() },
                                            onOpenEarningsTab = { viewModel.selectTab(TerminalTab.EARNINGS) },
                                            onOpenAiCopilot = { viewModel.selectTab(TerminalTab.AI_RESEARCH) },
                                            onOpenSearch = { viewModel.setSearchOpen(true) },
                                            onOpenCustomizeDashboard = { viewModel.setCustomizeDashboardOpen(true) },
                                            onOpenKeyboardShortcuts = { viewModel.setShortcutsDialogOpen(true) },
                                            onResetDefaultWidgets = { viewModel.resetDashboardWidgets() }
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
                                            onDeleteThesis = { symbol -> viewModel.deleteThesis(symbol) },
                                            onExploreScreener = { viewModel.selectTab(TerminalTab.SCREENER) },
                                            onOpenSearch = { viewModel.setSearchOpen(true) }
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

        // Customizable Dashboard Widgets Dialog
        if (isCustomizeDashboardOpen) {
            DashboardCustomizeDialog(
                widgets = dashboardWidgets,
                isDarkTheme = isDarkTheme,
                onToggleWidget = { viewModel.toggleDashboardWidget(it) },
                onMoveWidget = { id, delta -> viewModel.moveDashboardWidget(id, delta) },
                onApplyPresetCompact = { viewModel.applyCompactDashboardPreset() },
                onResetDefault = { viewModel.resetDashboardWidgets() },
                onToggleTheme = { viewModel.toggleTheme() },
                onDismiss = { viewModel.setCustomizeDashboardOpen(false) }
            )
        }

        // Keyboard Shortcuts & Quick Command Palette Dialog
        if (isShortcutsDialogOpen) {
            KeyboardShortcutsDialog(
                commands = shortcutCommands,
                onDismiss = { viewModel.setShortcutsDialogOpen(false) }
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
    onOpenShortcuts: () -> Unit,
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
            onClick = onOpenShortcuts,
            modifier = Modifier
                .padding(bottom = 8.dp)
                .size(40.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(TerminalCard)
                .testTag("rail_shortcuts_button")
        ) {
            Icon(
                imageVector = Icons.Default.Keyboard,
                contentDescription = "Keyboard shortcuts",
                tint = CyanRS,
                modifier = Modifier.size(19.dp)
            )
        }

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
