package com.example.marketedge.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.marketedge.ai.AiUiState
import com.example.marketedge.data.MarketPulseData
import com.example.marketedge.data.MarketRepository
import com.example.marketedge.data.local.*
import com.example.marketedge.data.pipeline.*
import com.example.marketedge.model.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

enum class TerminalTab(val label: String) {
    PULSE("Pulse"),
    INDICES("Indices"),
    SCREENER("RS Screener"),
    EARNINGS("Earnings"),
    SAVED_NOTES("My Theses"),
    AI_RESEARCH("AI Copilot"),
    WEB_TERMINAL("Web View")
}

enum class ScreenerPreset(val label: String) {
    ALL("All Stocks"),
    SUPER_LEADERS("Super Momentum (RS≥95)"),
    ALL_WEATHER("All-Weather (RS>80)"),
    RESILIENT("Resilient in Correction"),
    POCKET_PIVOT("Pocket Pivot (>2x Vol)"),
    NEAR_52W("Within 5% 52W High")
}

enum class ScreenerSort(val label: String) {
    RS_DESC("RS Score (High to Low)"),
    NEAR_52W_HIGH("Closest to 52W High"),
    VOLUME_SURGE("Highest Volume Surge"),
    DAY_CHANGE("Top Gainers Today"),
    PRICE_DESC("Price (High to Low)")
}

enum class ScreenerViewMode(val label: String) {
    CARDS("Cards"),
    TABLE("Table"),
    HEATMAP("Heatmap")
}

class MarketEdgeViewModel(application: Application) : AndroidViewModel(application) {

    private val db = AppDatabase.getInstance(application)
    private val dashboardPrefs = DashboardPreferences(application)
    private val geminiRepo = com.example.marketedge.ai.GeminiResearchRepository()
    private val thesisDao = db.thesisNoteDao()
    private val auditDao = db.pipelineAuditDao()
    private val snapshotDao = db.cachedSnapshotDao()
    private val savedScreenerDao = db.savedScreenerDao()
    private val watchlistDao = db.watchlistDao()
    private val recentStockDao = db.recentStockDao()

    private val pipelineCoordinator = MarketPipelineCoordinator(
        auditDao = auditDao,
        snapshotDao = snapshotDao,
        geminiRepo = geminiRepo
    )

    private val _isDarkTheme = MutableStateFlow(dashboardPrefs.loadDarkTheme())
    val isDarkTheme: StateFlow<Boolean> = _isDarkTheme.asStateFlow()

    private val _dashboardWidgets = MutableStateFlow(dashboardPrefs.loadWidgetLayout())
    val dashboardWidgets: StateFlow<List<DashboardWidgetItem>> = _dashboardWidgets.asStateFlow()

    private val _isCustomizeDashboardOpen = MutableStateFlow(false)
    val isCustomizeDashboardOpen: StateFlow<Boolean> = _isCustomizeDashboardOpen.asStateFlow()

    private val _isShortcutsDialogOpen = MutableStateFlow(false)
    val isShortcutsDialogOpen: StateFlow<Boolean> = _isShortcutsDialogOpen.asStateFlow()

    private val _isDashboardRefreshing = MutableStateFlow(true)
    val isDashboardRefreshing: StateFlow<Boolean> = _isDashboardRefreshing.asStateFlow()

    private val _currentTab = MutableStateFlow(TerminalTab.PULSE)
    val currentTab: StateFlow<TerminalTab> = _currentTab.asStateFlow()

    private val _selectedStock = MutableStateFlow<ScreenerStock?>(null)
    val selectedStock: StateFlow<ScreenerStock?> = _selectedStock.asStateFlow()

    private val _isSearchOpen = MutableStateFlow(false)
    val isSearchOpen: StateFlow<Boolean> = _isSearchOpen.asStateFlow()

    private val _isPipelineMonitorOpen = MutableStateFlow(false)
    val isPipelineMonitorOpen: StateFlow<Boolean> = _isPipelineMonitorOpen.asStateFlow()

    private val _globalSearchQuery = MutableStateFlow("")
    val globalSearchQuery: StateFlow<String> = _globalSearchQuery.asStateFlow()

    // Market Pulse
    private val _pulseData = MutableStateFlow(MarketRepository.getMarketPulse())
    val pulseData: StateFlow<MarketPulseData> = _pulseData.asStateFlow()

    // Bloomberg-style Morning Briefing AI editorial state
    private val _briefingAiNarrative = MutableStateFlow<MorningBriefingAiNarrative?>(null)
    private val _briefingAiState = MutableStateFlow<BriefingAiState>(BriefingAiState.Idle)
    val briefingAiState: StateFlow<BriefingAiState> = _briefingAiState.asStateFlow()

    // Real-Time 1-Second Streaming Engine State
    private val _isLiveStreaming = MutableStateFlow(false)
    val isLiveStreaming: StateFlow<Boolean> = _isLiveStreaming.asStateFlow()

    private val _streamTick = MutableStateFlow(0)
    val streamTick: StateFlow<Int> = _streamTick.asStateFlow()

    // Pipeline & AI Summary State
    val pipelineStatus: StateFlow<PipelineStatusState> = pipelineCoordinator.status
    val aiMarketSummaryState: StateFlow<AiUiState> = pipelineCoordinator.aiMarketSummaryState

    val auditLogs: StateFlow<List<PipelineAuditLogEntity>> = auditDao.getRecentLogs()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val cachedSnapshot: StateFlow<CachedSnapshotEntity?> = snapshotDao.observeLatestSnapshot()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    // Watchlist, Recently Viewed & Saved Screeners (Persisted in Room)
    val watchlistItems: StateFlow<List<WatchlistItemEntity>> = watchlistDao.getWatchlist()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val watchlistSymbols: StateFlow<Set<String>> = watchlistItems
        .map { list -> list.map { it.symbol.uppercase() }.toSet() }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptySet())

    val recentStocks: StateFlow<List<RecentStockEntity>> = recentStockDao.getRecentStocks()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val savedScreeners: StateFlow<List<SavedScreenerEntity>> = savedScreenerDao.getAllSavedScreeners()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Indices
    private val _indices = MutableStateFlow(MarketRepository.getIndices())
    val indices: StateFlow<List<IndexSummary>> = _indices.asStateFlow()

    private val _selectedCategory = MutableStateFlow<IndexCategory?>(null)
    val selectedCategory: StateFlow<IndexCategory?> = _selectedCategory.asStateFlow()

    // Screener State & Advanced Phase 2 Filters
    private val _screenerStocks = MutableStateFlow(MarketRepository.getScreenerStocks())
    val allStocks: StateFlow<List<ScreenerStock>> = _screenerStocks.asStateFlow()

    private val _activePreset = MutableStateFlow(ScreenerPreset.ALL)
    val activePreset: StateFlow<ScreenerPreset> = _activePreset.asStateFlow()

    private val _activeSort = MutableStateFlow(ScreenerSort.RS_DESC)
    val activeSort: StateFlow<ScreenerSort> = _activeSort.asStateFlow()

    private val _selectedSector = MutableStateFlow("All")
    val selectedSector: StateFlow<String> = _selectedSector.asStateFlow()

    private val _minRsFilter = MutableStateFlow(0)
    val minRsFilter: StateFlow<Int> = _minRsFilter.asStateFlow()

    private val _marketCapFilter = MutableStateFlow("All")
    val marketCapFilter: StateFlow<String> = _marketCapFilter.asStateFlow()

    private val _minVolumeFilter = MutableStateFlow(0f)
    val minVolumeFilter: StateFlow<Float> = _minVolumeFilter.asStateFlow()

    private val _watchlistOnlyFilter = MutableStateFlow(false)
    val watchlistOnlyFilter: StateFlow<Boolean> = _watchlistOnlyFilter.asStateFlow()

    // Earnings Radar State
    private val _earningsResults = MutableStateFlow(MarketRepository.getEarningsResults())
    val earningsResults: StateFlow<List<EarningsResult>> = _earningsResults.asStateFlow()

    private val _upcomingEarnings = MutableStateFlow(MarketRepository.getUpcomingEarnings())
    val upcomingEarnings: StateFlow<List<UpcomingEarnings>> = _upcomingEarnings.asStateFlow()

    private val _earningsFilter = MutableStateFlow("All")
    val earningsFilter: StateFlow<String> = _earningsFilter.asStateFlow()

    // All Saved Theses Notes from Room
    val savedTheses: StateFlow<List<ThesisNoteEntity>> = thesisDao.getAllNotes()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Active Stock Note
    val activeStockThesis: StateFlow<ThesisNoteEntity?> = _selectedStock
        .flatMapLatest { stock ->
            if (stock != null) thesisDao.getNoteForStock(stock.symbol)
            else flowOf(null)
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    // Derived Screener Results combining Presets, Sector, Advanced Filters, Watchlist & Sort
    private data class AdvancedFilterTuple(
        val minRs: Int,
        val capCategory: String,
        val minVol: Float,
        val watchlistOnly: Boolean,
        val watchlistSymbols: Set<String>
    )

    private val advancedFiltersFlow = combine(
        _minRsFilter,
        _marketCapFilter,
        _minVolumeFilter,
        _watchlistOnlyFilter,
        watchlistSymbols
    ) { minRs, cap, minVol, wlOnly, wlSet ->
        AdvancedFilterTuple(minRs, cap, minVol, wlOnly, wlSet)
    }

    val filteredScreenerStocks: StateFlow<List<ScreenerStock>> = combine(
        _screenerStocks,
        _activePreset,
        _activeSort,
        _selectedSector,
        advancedFiltersFlow
    ) { stocks, preset, sort, sector, adv ->
        var list = stocks

        if (sector != "All") {
            list = list.filter { it.sector.contains(sector, ignoreCase = true) }
        }

        if (adv.minRs > 0) {
            list = list.filter { it.rsScore >= adv.minRs }
        }

        if (adv.capCategory != "All") {
            list = list.filter { it.marketCapCategory.equals(adv.capCategory, ignoreCase = true) }
        }

        if (adv.minVol > 0f) {
            list = list.filter { it.volumeMultiplier >= adv.minVol }
        }

        if (adv.watchlistOnly) {
            list = list.filter { it.symbol.uppercase() in adv.watchlistSymbols }
        }

        list = when (preset) {
            ScreenerPreset.ALL -> list
            ScreenerPreset.SUPER_LEADERS -> list.filter { it.rsScore >= 95 }
            ScreenerPreset.ALL_WEATHER -> list.filter { it.rsScore >= 80 && it.currentPrice >= it.sma50 }
            ScreenerPreset.RESILIENT -> list.filter { it.isResilientInCorrection }
            ScreenerPreset.POCKET_PIVOT -> list.filter { it.isPocketPivot }
            ScreenerPreset.NEAR_52W -> list.filter { it.isNear52WHigh }
        }

        when (sort) {
            ScreenerSort.RS_DESC -> list.sortedByDescending { it.rsScore }
            ScreenerSort.NEAR_52W_HIGH -> list.sortedByDescending { it.distanceFrom52WHighPercent }
            ScreenerSort.VOLUME_SURGE -> list.sortedByDescending { it.volumeMultiplier }
            ScreenerSort.DAY_CHANGE -> list.sortedByDescending { it.changePercent }
            ScreenerSort.PRICE_DESC -> list.sortedByDescending { it.currentPrice }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Derived Earnings Results
    val filteredEarningsResults: StateFlow<List<EarningsResult>> = combine(
        _earningsResults,
        _earningsFilter
    ) { results, filter ->
        when (filter) {
            "All" -> results
            "Strong Beat" -> results.filter { it.verdict == EarningsVerdict.STRONG_BEAT }
            "In-Line" -> results.filter { it.verdict == EarningsVerdict.IN_LINE }
            "Weak Miss" -> results.filter { it.verdict == EarningsVerdict.WEAK_MISS }
            "Upper Circuit" -> results.filter { it.isUpperCircuit || it.priceReactionPercent >= 14.0 }
            else -> results
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Global Search Matches (Ticker, Company, Sector, or Pattern)
    val searchResults: StateFlow<List<ScreenerStock>> = combine(
        _screenerStocks,
        _globalSearchQuery
    ) { stocks, query ->
        if (query.isBlank()) emptyList()
        else {
            val q = query.trim()
            stocks.filter { stock ->
                stock.symbol.contains(q, ignoreCase = true) ||
                    stock.name.contains(q, ignoreCase = true) ||
                    stock.sector.contains(q, ignoreCase = true) ||
                    stock.patterns.any { it.contains(q, ignoreCase = true) }
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Derived Bloomberg-Style Morning Briefing (instantly populated from live telemetry + AI overlay)
    val morningBriefing: StateFlow<MorningBriefing> = combine(
        _pulseData,
        _screenerStocks,
        _earningsResults,
        _upcomingEarnings,
        _briefingAiNarrative
    ) { pulse, stocks, earnings, upcoming, aiNarrative ->
        MorningBriefingGenerator.buildBaseline(
            pulse = pulse,
            stocks = stocks,
            earnings = earnings,
            upcomingEarnings = upcoming,
            aiNarrative = aiNarrative
        )
    }.stateIn(
        viewModelScope,
        SharingStarted.WhileSubscribed(5000),
        MorningBriefingGenerator.buildBaseline(
            pulse = MarketRepository.getMarketPulse(),
            stocks = MarketRepository.getScreenerStocks(),
            earnings = MarketRepository.getEarningsResults(),
            upcomingEarnings = MarketRepository.getUpcomingEarnings(),
            aiNarrative = null
        )
    )

    init {
        startStreamingEngine()
        startScheduledCronLoop()
        runInitialValidationSync()
    }

    private fun runInitialValidationSync() {
        viewModelScope.launch {
            _isDashboardRefreshing.value = true
            try {
                // Brief skeleton reveal while running boot validation & cache persistence
                delay(320)
                pipelineCoordinator.executeCycle(
                    triggerType = "BOOT",
                    simulateSourceFailure = false,
                    generateAiSummary = false,
                    onBundlePublished = ::publishValidatedBundle
                )
            } finally {
                _isDashboardRefreshing.value = false
            }
            // Automatically generate the Bloomberg-style Morning Briefing AI narrative
            refreshMorningBriefing()
        }
    }

    private fun startScheduledCronLoop() {
        viewModelScope.launch {
            while (true) {
                delay(10_000L)
                val current = pipelineStatus.value
                if (current.isCronEnabled && !current.isRunning && System.currentTimeMillis() >= current.nextRunTimestampMs) {
                    pipelineCoordinator.executeCycle(
                        triggerType = "CRON",
                        simulateSourceFailure = false,
                        generateAiSummary = current.autoAiSummaryEnabled,
                        onBundlePublished = ::publishValidatedBundle
                    )
                }
            }
        }
    }

    private fun publishValidatedBundle(bundle: ValidatedMarketBundle) {
        _pulseData.value = bundle.pulse
        _indices.value = bundle.indices
        _screenerStocks.value = bundle.stocks
        _earningsResults.value = bundle.earnings
        _upcomingEarnings.value = bundle.upcomingEarnings
    }

    private fun startStreamingEngine() {
        viewModelScope.launch {
            while (true) {
                delay(1000)
                if (_isLiveStreaming.value) {
                    _streamTick.value += 1
                    val delta50 = (kotlin.random.Random.nextDouble() - 0.49) * 2.8
                    val delta500 = delta50 * 0.94
                    val currentPulse = _pulseData.value
                    val new50 = currentPulse.nifty50Level + delta50
                    val new50Chg = currentPulse.nifty50Change + delta50
                    val prevClose50 = 25255.05
                    val new50Pct = (new50Chg / prevClose50) * 100

                    val new500 = currentPulse.nifty500Level + delta500
                    val new500Chg = currentPulse.nifty500Change + delta500
                    val prevClose500 = 23566.90
                    val new500Pct = (new500Chg / prevClose500) * 100

                    _pulseData.value = currentPulse.copy(
                        nifty50Level = new50,
                        nifty50Change = new50Chg,
                        nifty50ChangePercent = new50Pct,
                        nifty500Level = new500,
                        nifty500Change = new500Chg,
                        nifty500ChangePercent = new500Pct
                    )
                }
            }
        }
    }

    // Morning Briefing AI Refresh (Firebase AI Logic structured JSON)
    fun refreshMorningBriefing() {
        if (_briefingAiState.value is BriefingAiState.Generating) return
        viewModelScope.launch {
            _briefingAiState.value = BriefingAiState.Generating
            try {
                val narrative = geminiRepo.generateMorningBriefingNarrative(
                    pulse = _pulseData.value,
                    stocks = _screenerStocks.value,
                    earnings = _earningsResults.value
                )
                _briefingAiNarrative.value = narrative
                val updatedLabel = java.text.SimpleDateFormat("HH:mm", java.util.Locale.ENGLISH).format(java.util.Date())
                _briefingAiState.value = BriefingAiState.Enhanced(updatedLabel)
            } catch (e: kotlinx.coroutines.TimeoutCancellationException) {
                android.util.Log.e("MarketEdgeVM", "Morning briefing AI timed out", e)
                _briefingAiState.value = BriefingAiState.Error("Request timed out — showing live quantitative brief.")
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                val detail = geminiRepo.describeError(e, "Unable to fetch AI desk note — tap refresh to retry.")
                android.util.Log.e("MarketEdgeVM", "Morning briefing AI failed: $detail", e)
                _briefingAiState.value = BriefingAiState.Error(detail)
            }
        }
    }

    // Customizable Dashboard Widgets & Shortcut Modals
    fun setCustomizeDashboardOpen(open: Boolean) {
        _isCustomizeDashboardOpen.value = open
    }

    fun setShortcutsDialogOpen(open: Boolean) {
        _isShortcutsDialogOpen.value = open
    }

    fun toggleDashboardWidget(id: DashboardWidgetId) {
        val updated = _dashboardWidgets.value.map { item ->
            if (item.id == id) item.copy(isVisible = !item.isVisible) else item
        }
        _dashboardWidgets.value = updated
        dashboardPrefs.saveWidgetLayout(updated)
    }

    fun moveDashboardWidget(id: DashboardWidgetId, delta: Int) {
        val current = _dashboardWidgets.value.toMutableList()
        val idx = current.indexOfFirst { it.id == id }
        if (idx == -1) return
        val target = (idx + delta).coerceIn(0, current.lastIndex)
        if (target == idx) return
        val item = current.removeAt(idx)
        current.add(target, item)
        _dashboardWidgets.value = current
        dashboardPrefs.saveWidgetLayout(current)
    }

    fun applyCompactDashboardPreset() {
        val compact = DashboardPreferences.compactFocusLayout()
        _dashboardWidgets.value = compact
        dashboardPrefs.saveWidgetLayout(compact)
    }

    fun resetDashboardWidgets() {
        val defaults = DashboardPreferences.defaultLayout()
        _dashboardWidgets.value = defaults
        dashboardPrefs.saveWidgetLayout(defaults)
    }

    // Pipeline Controls
    fun setPipelineMonitorOpen(open: Boolean) {
        _isPipelineMonitorOpen.value = open
    }

    fun setCronSchedule(schedule: CronSchedule) {
        pipelineCoordinator.setSchedule(schedule)
    }

    fun setCronEnabled(enabled: Boolean) {
        pipelineCoordinator.setCronEnabled(enabled)
    }

    fun setAutoAiSummaryEnabled(enabled: Boolean) {
        pipelineCoordinator.setAutoAiSummaryEnabled(enabled)
    }

    fun triggerManualPipelineSync(simulateFailure: Boolean = false) {
        viewModelScope.launch {
            if (!simulateFailure) _isDashboardRefreshing.value = true
            try {
                if (!simulateFailure) delay(280)
                pipelineCoordinator.executeCycle(
                    triggerType = if (simulateFailure) "FAILOVER_TEST" else "MANUAL",
                    simulateSourceFailure = simulateFailure,
                    generateAiSummary = !simulateFailure && pipelineStatus.value.autoAiSummaryEnabled,
                    onBundlePublished = ::publishValidatedBundle
                )
            } finally {
                _isDashboardRefreshing.value = false
            }
        }
    }

    fun refreshAiMarketSummary() {
        viewModelScope.launch {
            pipelineCoordinator.generateAiMarketSummaryOnly(
                ValidatedMarketBundle(
                    pulse = _pulseData.value,
                    indices = _indices.value,
                    stocks = _screenerStocks.value,
                    earnings = _earningsResults.value,
                    upcomingEarnings = _upcomingEarnings.value
                )
            )
        }
    }

    fun clearAuditLogs() {
        viewModelScope.launch { auditDao.clearLogs() }
    }

    // Navigation & Discovery
    fun toggleStreaming() {
        _isLiveStreaming.value = !_isLiveStreaming.value
    }

    fun selectTab(tab: TerminalTab) {
        _currentTab.value = tab
        _selectedStock.value = null
    }

    fun openStockDetail(stock: ScreenerStock) {
        _selectedStock.value = stock
        _isSearchOpen.value = false
        viewModelScope.launch {
            recentStockDao.recordView(
                RecentStockEntity(
                    symbol = stock.symbol,
                    companyName = stock.name,
                    viewedAtMs = System.currentTimeMillis()
                )
            )
        }
    }

    fun openStockBySymbol(symbol: String) {
        val stock = _screenerStocks.value.firstOrNull { it.symbol.equals(symbol, ignoreCase = true) }
        if (stock != null) {
            openStockDetail(stock)
        }
    }

    fun openSectorInScreener(sector: String) {
        _selectedSector.value = sector
        _activePreset.value = ScreenerPreset.ALL
        _selectedStock.value = null
        _currentTab.value = TerminalTab.SCREENER
    }

    fun closeStockDetail() {
        _selectedStock.value = null
    }

    fun setSearchOpen(open: Boolean) {
        _isSearchOpen.value = open
        if (!open) _globalSearchQuery.value = ""
    }

    fun updateSearchQuery(query: String) {
        _globalSearchQuery.value = query
    }

    fun dismissActiveOverlaysOrBack(): Boolean {
        return when {
            _isShortcutsDialogOpen.value -> {
                _isShortcutsDialogOpen.value = false
                true
            }
            _isCustomizeDashboardOpen.value -> {
                _isCustomizeDashboardOpen.value = false
                true
            }
            _isPipelineMonitorOpen.value -> {
                _isPipelineMonitorOpen.value = false
                true
            }
            _isSearchOpen.value -> {
                setSearchOpen(false)
                true
            }
            _selectedStock.value != null -> {
                closeStockDetail()
                true
            }
            else -> false
        }
    }

    // Watchlist Actions
    fun toggleWatchlist(stock: ScreenerStock) {
        viewModelScope.launch {
            val isSaved = stock.symbol.uppercase() in watchlistSymbols.value
            if (isSaved) {
                watchlistDao.removeFromWatchlist(stock.symbol)
            } else {
                watchlistDao.addToWatchlist(
                    WatchlistItemEntity(
                        symbol = stock.symbol,
                        companyName = stock.name,
                        addedAtMs = System.currentTimeMillis()
                    )
                )
            }
        }
    }

    // Screener Filter & Saved Screener Actions
    fun setScreenerPreset(preset: ScreenerPreset) {
        _activePreset.value = preset
    }

    fun setScreenerSort(sort: ScreenerSort) {
        _activeSort.value = sort
    }

    fun setScreenerSector(sector: String) {
        _selectedSector.value = sector
    }

    fun setMinRsFilter(minRs: Int) {
        _minRsFilter.value = minRs
    }

    fun setMarketCapFilter(cap: String) {
        _marketCapFilter.value = cap
    }

    fun setMinVolumeFilter(minVol: Float) {
        _minVolumeFilter.value = minVol
    }

    fun setWatchlistOnlyFilter(only: Boolean) {
        _watchlistOnlyFilter.value = only
    }

    fun resetScreenerFilters() {
        _activePreset.value = ScreenerPreset.ALL
        _selectedSector.value = "All"
        _minRsFilter.value = 0
        _marketCapFilter.value = "All"
        _minVolumeFilter.value = 0f
        _watchlistOnlyFilter.value = false
    }

    fun saveCurrentScreener(name: String) {
        val trimmed = name.trim()
        if (trimmed.isEmpty()) return
        viewModelScope.launch {
            savedScreenerDao.insertScreener(
                SavedScreenerEntity(
                    name = trimmed,
                    presetName = _activePreset.value.name,
                    sector = _selectedSector.value,
                    minRsScore = _minRsFilter.value,
                    marketCapFilter = _marketCapFilter.value,
                    minVolumeMultiplier = _minVolumeFilter.value,
                    sortName = _activeSort.value.name
                )
            )
        }
    }

    fun applySavedScreener(saved: SavedScreenerEntity) {
        _activePreset.value = ScreenerPreset.values().firstOrNull { it.name == saved.presetName } ?: ScreenerPreset.ALL
        _selectedSector.value = saved.sector
        _minRsFilter.value = saved.minRsScore
        _marketCapFilter.value = saved.marketCapFilter
        _minVolumeFilter.value = saved.minVolumeMultiplier
        _activeSort.value = ScreenerSort.values().firstOrNull { it.name == saved.sortName } ?: ScreenerSort.RS_DESC
        _watchlistOnlyFilter.value = false
        _selectedStock.value = null
        _currentTab.value = TerminalTab.SCREENER
        _isSearchOpen.value = false
    }

    fun deleteSavedScreener(id: Long) {
        viewModelScope.launch {
            savedScreenerDao.deleteScreener(id)
        }
    }

    fun setEarningsFilter(filter: String) {
        _earningsFilter.value = filter
    }

    fun setCategoryFilter(category: IndexCategory?) {
        _selectedCategory.value = category
    }

    fun toggleTheme() {
        val next = !_isDarkTheme.value
        _isDarkTheme.value = next
        dashboardPrefs.saveDarkTheme(next)
    }

    fun refreshAll() {
        triggerManualPipelineSync(simulateFailure = false)
        refreshMorningBriefing()
    }

    fun saveThesis(
        symbol: String,
        companyName: String,
        thesisText: String,
        catalysts: String,
        targetValuation: String,
        riskFactors: String
    ) {
        viewModelScope.launch {
            val entity = ThesisNoteEntity(
                symbol = symbol,
                companyName = companyName,
                thesisText = thesisText,
                catalysts = catalysts,
                targetValuation = targetValuation,
                riskFactors = riskFactors,
                updatedAt = System.currentTimeMillis()
            )
            thesisDao.saveNote(entity)
        }
    }

    fun deleteThesis(symbol: String) {
        viewModelScope.launch {
            thesisDao.deleteNote(symbol)
        }
    }
}
