package com.example.marketedge.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.BorderStroke
import androidx.compose.ui.res.stringResource
import com.example.R
import com.example.marketedge.ai.AiUiState
import com.example.marketedge.data.local.ThesisNoteEntity
import com.example.marketedge.model.EarningsResult
import com.example.marketedge.model.EarningsVerdict
import com.example.marketedge.model.ScreenerStock
import com.example.marketedge.ui.components.CandlestickChart
import com.example.marketedge.ui.components.RangeBar52W
import com.example.marketedge.ui.components.RsScoreBadge
import com.example.marketedge.ui.components.StockQuantStatistics
import com.example.marketedge.ui.components.VolumeSurgeBadge
import com.example.ui.theme.*

@Composable
fun StockDetailScreen(
    stock: ScreenerStock,
    savedThesis: ThesisNoteEntity?,
    latestEarnings: EarningsResult? = null,
    isWatchlisted: Boolean = false,
    onToggleWatchlist: () -> Unit = {},
    aiBriefState: AiUiState = AiUiState.Idle,
    onGenerateAiBrief: () -> Unit = {},
    onAskAiAboutStock: () -> Unit = {},
    onSaveThesis: (thesis: String, catalysts: String, target: String, risks: String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    val context = LocalContext.current

    var thesisInput by remember(savedThesis) { mutableStateOf(savedThesis?.thesisText ?: "") }
    var catalystsInput by remember(savedThesis) { mutableStateOf(savedThesis?.catalysts ?: "") }
    var targetInput by remember(savedThesis) { mutableStateOf(savedThesis?.targetValuation ?: "") }
    var risksInput by remember(savedThesis) { mutableStateOf(savedThesis?.riskFactors ?: "") }
    var isEditingThesis by remember { mutableStateOf(savedThesis == null) }

    fun openBrowser(url: String) {
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
            context.startActivity(intent)
        } catch (e: Exception) {
            Toast.makeText(context, "Cannot open link: ${e.localizedMessage}", Toast.LENGTH_SHORT).show()
        }
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(TerminalBackground),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 90.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Navigation Top Bar with Watchlist Toggle
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(TerminalCard)
                            .testTag("detail_back_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back",
                            tint = CyanRS,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text(
                            text = "${stock.symbol} TERMINAL",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Black,
                            fontFamily = FontFamily.Monospace,
                            color = TextPrimary
                        )
                        Text(
                            text = "${stock.name} • ${stock.sector}",
                            fontSize = 11.sp,
                            color = TextSecondary,
                            maxLines = 1
                        )
                    }
                }

                IconButton(
                    onClick = onToggleWatchlist,
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (isWatchlisted) AmberGold.copy(alpha = 0.16f) else TerminalCard)
                        .border(
                            1.dp,
                            if (isWatchlisted) AmberGold else TerminalBorder,
                            RoundedCornerShape(8.dp)
                        )
                        .testTag("detail_watchlist_toggle")
                ) {
                    Icon(
                        imageVector = if (isWatchlisted) Icons.Default.Star else Icons.Default.StarBorder,
                        contentDescription = if (isWatchlisted) "Remove from watchlist" else "Add to watchlist",
                        tint = if (isWatchlisted) AmberGold else TextSecondary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }

        // Header Price & RS Metrics
        item {
            StockHeaderCard(stock = stock)
        }

        // Phase 2 Key Financial & Risk Metrics Summary Strip
        item {
            StockKeyMetricsMatrix(stock = stock)
        }

        // Larger Interactive Candlestick + Volume + Indicators Chart (Prominent Top Placement)
        item {
            Column {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "TECHNICAL PRICE & RS CHART",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.8.sp,
                        color = TextPrimary
                    )
                    Text(
                        text = "Drag across candles to inspect",
                        fontSize = 10.sp,
                        color = TextSecondary
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                CandlestickChart(candles = stock.candles)
            }
        }

        // 52-Week Range Bar
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(TerminalSurface)
                    .border(1.dp, TerminalBorder, RoundedCornerShape(10.dp))
                    .padding(12.dp)
            ) {
                RangeBar52W(
                    low = stock.low52W,
                    high = stock.high52W,
                    current = stock.currentPrice
                )
            }
        }

        // Key Moving Averages Grid
        item {
            MovingAveragesGrid(stock = stock)
        }

        // Pattern Scanner Tags
        item {
            PatternScannerSection(patterns = stock.patterns)
        }

        // Latest Quarterly Earnings Summary (when available)
        if (latestEarnings != null) {
            item {
                StockLatestEarningsSummary(earnings = latestEarnings)
            }
        }

        // Gemini AI Research Brief Section
        item {
            StockAiBriefSection(
                symbol = stock.symbol,
                briefState = aiBriefState,
                onGenerateBrief = onGenerateAiBrief,
                onAskFollowUp = onAskAiAboutStock
            )
        }

        // Quantitative Risk & Statistical Profile (Standard Deviation, Correlation & Beta)
        item {
            StockQuantStatistics(
                stats = stock.quantStats,
                currentPrice = stock.currentPrice,
                symbol = stock.symbol
            )
        }

        // Concall & Corporate Filings Hub
        item {
            ConcallHubSection(
                dossier = stock.concall,
                symbol = stock.symbol,
                onOpenLink = { openBrowser(it) }
            )
        }

        // Private Custom Investment Thesis & Notes Hub
        item {
            InvestmentThesisSection(
                symbol = stock.symbol,
                savedThesis = savedThesis,
                thesisInput = thesisInput,
                catalystsInput = catalystsInput,
                targetInput = targetInput,
                risksInput = risksInput,
                isEditing = isEditingThesis,
                onThesisChange = { thesisInput = it },
                onCatalystsChange = { catalystsInput = it },
                onTargetChange = { targetInput = it },
                onRisksChange = { risksInput = it },
                onToggleEdit = { isEditingThesis = !isEditingThesis },
                onSave = {
                    onSaveThesis(thesisInput, catalystsInput, targetInput, risksInput)
                    isEditingThesis = false
                    Toast.makeText(context, "Thesis saved for ${stock.symbol}!", Toast.LENGTH_SHORT).show()
                }
            )
        }
    }
}

@Composable
private fun StockHeaderCard(stock: ScreenerStock) {
    val isPositive = stock.changePercent >= 0

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(TerminalSurface)
            .border(1.dp, TerminalBorder, RoundedCornerShape(12.dp))
            .padding(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top
        ) {
            Column {
                Text(
                    text = "₹${String.format("%,.2f", stock.currentPrice)}",
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Black,
                    fontFamily = FontFamily.Monospace,
                    color = TextPrimary
                )
                Spacer(modifier = Modifier.height(2.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "${if (isPositive) "+" else ""}${String.format("%.2f", stock.changePercent)}%",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        color = if (isPositive) BullishGreen else BearishRed
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Dist from 52W High: ${String.format("%.1f", stock.distanceFrom52WHighPercent)}%",
                        fontSize = 11.sp,
                        fontFamily = FontFamily.Monospace,
                        color = if (stock.isNear52WHigh) BullishGreen else TextSecondary
                    )
                }
            }

            Column(horizontalAlignment = Alignment.End) {
                RsScoreBadge(rsScore = stock.rsScore)
                Spacer(modifier = Modifier.height(6.dp))
                VolumeSurgeBadge(multiplier = stock.volumeMultiplier)
            }
        }
    }
}

@Composable
private fun StockKeyMetricsMatrix(stock: ScreenerStock) {
    val alpha = stock.threeMonthReturnPercent - stock.nifty500ThreeMonthReturn
    val q = stock.quantStats

    TerminalCardContainer(contentPadding = PaddingValues(12.dp)) {
        Text(
            text = "KEY FINANCIAL & MOMENTUM METRICS",
            fontSize = 10.sp,
            fontWeight = FontWeight.Black,
            letterSpacing = 0.6.sp,
            color = TextTertiary
        )
        Spacer(modifier = Modifier.height(8.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            MetricMiniTile(
                label = "3M Alpha vs N500",
                value = "${if (alpha >= 0) "+" else ""}${String.format("%.1f", alpha)}%",
                color = if (alpha >= 0) BullishGreen else BearishRed,
                modifier = Modifier.weight(1f)
            )
            MetricMiniTile(
                label = "Ann. Volatility",
                value = "${String.format("%.1f", q.standardDeviationAnnualized)}%",
                color = AmberGold,
                modifier = Modifier.weight(1f)
            )
            MetricMiniTile(
                label = "Beta (N500)",
                value = String.format("%.2f", q.betaNifty500),
                color = CyanRS,
                modifier = Modifier.weight(1f)
            )
            MetricMiniTile(
                label = "Sharpe Ratio",
                value = String.format("%.2f", q.sharpeRatio),
                color = if (q.sharpeRatio >= 1.0) BullishGreen else TextPrimary,
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun MetricMiniTile(
    label: String,
    value: String,
    color: androidx.compose.ui.graphics.Color,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(MarketRadius.Sm)
            .background(TerminalCard)
            .padding(horizontal = 6.dp, vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            text = value,
            fontSize = 12.sp,
            fontWeight = FontWeight.Black,
            fontFamily = FontFamily.Monospace,
            color = color
        )
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = label,
            fontSize = 8.sp,
            color = TextSecondary,
            maxLines = 1
        )
    }
}

@Composable
private fun StockLatestEarningsSummary(earnings: EarningsResult) {
    val accentColor = when (earnings.verdict) {
        EarningsVerdict.STRONG_BEAT -> BullishGreen
        EarningsVerdict.IN_LINE -> AmberGold
        EarningsVerdict.WEAK_MISS -> BearishRed
    }
    TerminalCardContainer(borderColor = accentColor.copy(alpha = 0.45f)) {
        TerminalSectionHeader(
            title = "LATEST EARNINGS SUMMARY (${earnings.quarter})",
            subtitle = "Quarterly performance & post-result reaction",
            trailing = {
                StatusPill(label = earnings.verdict.label.uppercase(), accentColor = accentColor)
            }
        )
        Spacer(modifier = Modifier.height(10.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(MarketRadius.Md)
                .background(TerminalCard)
                .padding(10.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text("Revenue", fontSize = 9.sp, color = TextTertiary)
                Text(
                    text = "₹${String.format("%,.0f", earnings.revenueCr)} Cr",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = TextPrimary
                )
                Text(
                    text = "YoY ${String.format("%+.1f", earnings.revenueYoy)}%",
                    fontSize = 10.sp,
                    fontFamily = FontFamily.Monospace,
                    color = if (earnings.revenueYoy >= 0) BullishGreen else BearishRed
                )
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("PAT", fontSize = 9.sp, color = TextTertiary)
                Text(
                    text = "₹${String.format("%,.0f", earnings.patCr)} Cr",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = TextPrimary
                )
                Text(
                    text = "YoY ${String.format("%+.1f", earnings.patYoy)}%",
                    fontSize = 10.sp,
                    fontFamily = FontFamily.Monospace,
                    color = if (earnings.patYoy >= 0) BullishGreen else BearishRed
                )
            }
            Column(horizontalAlignment = Alignment.End) {
                Text("Price Reaction", fontSize = 9.sp, color = TextTertiary)
                Text(
                    text = "${String.format("%+.1f", earnings.priceReactionPercent)}%",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Black,
                    fontFamily = FontFamily.Monospace,
                    color = if (earnings.priceReactionPercent >= 0) BullishGreen else BearishRed
                )
                Text(
                    text = "${String.format("%.1f", earnings.volumeMultiplier)}x Vol",
                    fontSize = 10.sp,
                    color = CyanRS
                )
            }
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = earnings.marketRemark,
            fontSize = 11.sp,
            lineHeight = 16.sp,
            color = TextSecondary
        )
    }
}

@Composable
private fun MovingAveragesGrid(stock: ScreenerStock) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        val p = stock.currentPrice
        MaCard(
            name = "21 EMA",
            value = stock.ema21,
            isAbove = p >= stock.ema21,
            diffPercent = ((p - stock.ema21) / stock.ema21) * 100,
            color = CyanRS,
            modifier = Modifier.weight(1f)
        )
        MaCard(
            name = "50 SMA",
            value = stock.sma50,
            isAbove = p >= stock.sma50,
            diffPercent = ((p - stock.sma50) / stock.sma50) * 100,
            color = AmberGold,
            modifier = Modifier.weight(1f)
        )
        MaCard(
            name = "200 SMA",
            value = stock.sma200,
            isAbove = p >= stock.sma200,
            diffPercent = ((p - stock.sma200) / stock.sma200) * 100,
            color = PurpleMA,
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun MaCard(
    name: String,
    value: Double,
    isAbove: Boolean,
    diffPercent: Double,
    color: androidx.compose.ui.graphics.Color,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(TerminalSurface)
            .border(1.dp, TerminalBorder, RoundedCornerShape(8.dp))
            .padding(10.dp)
    ) {
        Text(text = name, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = color)
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = "₹${String.format("%,.0f", value)}",
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace,
            color = TextPrimary
        )
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = "${if (diffPercent >= 0) "+" else ""}${String.format("%.1f", diffPercent)}% (${if (isAbove) "Above" else "Below"})",
            fontSize = 9.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace,
            color = if (isAbove) BullishGreen else BearishRed
        )
    }
}

@Composable
private fun PatternScannerSection(patterns: List<String>) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(TerminalSurface)
            .border(1.dp, TerminalBorder, RoundedCornerShape(10.dp))
            .padding(12.dp)
    ) {
        Text(
            text = "AUTO-DETECTED TECHNICAL PATTERNS",
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.8.sp,
            color = TextPrimary
        )
        Spacer(modifier = Modifier.height(8.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            patterns.forEach { pattern ->
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(TerminalCard)
                        .border(1.dp, CyanRS.copy(alpha = 0.3f), RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 5.dp)
                ) {
                    Text(
                        text = pattern,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = CyanRS
                    )
                }
            }
        }
    }
}

@Composable
private fun StockAiBriefSection(
    symbol: String,
    briefState: AiUiState,
    onGenerateBrief: () -> Unit,
    onAskFollowUp: () -> Unit
) {
    val isBusy = briefState is AiUiState.Loading || briefState is AiUiState.Streaming

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(TerminalSurface)
            .border(1.dp, CyanRS.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
            .padding(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(CyanRS.copy(alpha = 0.14f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.AutoAwesome,
                        contentDescription = stringResource(R.string.ai_stock_brief_title),
                        tint = CyanRS,
                        modifier = Modifier.size(16.dp)
                    )
                }
                Spacer(modifier = Modifier.width(8.dp))
                Column {
                    Text(
                        text = stringResource(R.string.ai_stock_brief_title),
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Black,
                        letterSpacing = 0.8.sp,
                        color = CyanRS
                    )
                    Text(
                        text = stringResource(R.string.ai_stock_brief_subtitle),
                        fontSize = 10.sp,
                        color = TextSecondary
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        when (briefState) {
            is AiUiState.Idle -> {
                Text(
                    text = "Generate a live Gemini synthesis of $symbol's moving averages, RS momentum, volatility profile, and management guidance.",
                    fontSize = 11.sp,
                    lineHeight = 17.sp,
                    color = TextSecondary
                )
            }

            is AiUiState.Loading -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(TerminalCard)
                        .padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        strokeWidth = 2.dp,
                        color = CyanRS
                    )
                    Text(
                        text = "Analyzing $symbol telemetry & concall notes…",
                        fontSize = 12.sp,
                        color = TextSecondary
                    )
                }
            }

            is AiUiState.Streaming -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(TerminalCard)
                        .padding(12.dp)
                ) {
                    Text(
                        text = briefState.text,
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
                        .clip(RoundedCornerShape(8.dp))
                        .background(TerminalCard)
                        .padding(12.dp)
                        .testTag("stock_ai_brief_result")
                ) {
                    Text(
                        text = briefState.text,
                        fontSize = 12.sp,
                        lineHeight = 18.sp,
                        color = TextPrimary
                    )
                }
            }

            is AiUiState.Error -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(BearishRed.copy(alpha = 0.10f))
                        .border(1.dp, BearishRed.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                        .padding(10.dp)
                        .testTag("stock_ai_brief_error")
                ) {
                    Text(
                        text = briefState.message,
                        fontSize = 11.sp,
                        lineHeight = 16.sp,
                        color = BearishRed
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Button(
                onClick = onGenerateBrief,
                enabled = !isBusy,
                colors = ButtonDefaults.buttonColors(containerColor = CyanRS),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                modifier = Modifier
                    .weight(1f)
                    .defaultMinSize(minHeight = 48.dp)
                    .testTag("stock_generate_ai_brief_button")
            ) {
                Icon(
                    imageVector = Icons.Default.AutoAwesome,
                    contentDescription = null,
                    tint = TerminalSurface,
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = when (briefState) {
                        is AiUiState.Success -> stringResource(R.string.ai_regenerate_brief)
                        is AiUiState.Error -> stringResource(R.string.ai_retry)
                        else -> stringResource(R.string.ai_generate_brief)
                    },
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = TerminalSurface
                )
            }

            OutlinedButton(
                onClick = onAskFollowUp,
                border = BorderStroke(1.dp, CyanRS.copy(alpha = 0.5f)),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                modifier = Modifier
                    .weight(1f)
                    .defaultMinSize(minHeight = 48.dp)
                    .testTag("stock_ask_ai_followup_button")
            ) {
                Icon(
                    imageVector = Icons.Default.ChatBubbleOutline,
                    contentDescription = null,
                    tint = CyanRS,
                    modifier = Modifier.size(15.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = stringResource(R.string.ai_ask_followup),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = CyanRS
                )
            }
        }
    }
}

@Composable
private fun ConcallHubSection(
    dossier: com.example.marketedge.model.ConcallDossier,
    symbol: String,
    onOpenLink: (String) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(TerminalSurface)
            .border(1.dp, TerminalBorder, RoundedCornerShape(12.dp))
            .padding(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "CONCALL & CORPORATE DOSSIER",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 0.8.sp,
                    color = TextPrimary
                )
                Text(
                    text = "Official Recordings, PPTs, Transcripts & Filings",
                    fontSize = 10.sp,
                    color = TextSecondary
                )
            }
            Icon(
                imageVector = Icons.Default.Description,
                contentDescription = null,
                tint = CyanRS,
                modifier = Modifier.size(20.dp)
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        // Quarter & Concall Date Badge
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(6.dp))
                .background(CyanRS.copy(alpha = 0.10f))
                .border(1.dp, CyanRS.copy(alpha = 0.35f), RoundedCornerShape(6.dp))
                .padding(horizontal = 10.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = dossier.latestQuarter,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = CyanRS
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "•",
                    fontSize = 11.sp,
                    color = TextSecondary
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = dossier.concallDate,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Medium,
                    color = TextSecondary
                )
            }
            Text(
                text = "CORPORATE FILING",
                fontSize = 9.sp,
                fontWeight = FontWeight.Bold,
                color = CyanRS
            )
        }

        if (dossier.keyTakeaways.isNotEmpty()) {
            Spacer(modifier = Modifier.height(10.dp))
            Text(
                text = "MANAGEMENT HIGHLIGHTS & KEY TAKEAWAYS",
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.5.sp,
                color = AmberGold
            )
            Spacer(modifier = Modifier.height(6.dp))
            dossier.keyTakeaways.forEach { takeaway ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 3.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    Text(
                        text = "▸",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = CyanRS,
                        modifier = Modifier.padding(end = 6.dp)
                    )
                    Text(
                        text = takeaway,
                        fontSize = 11.sp,
                        lineHeight = 16.sp,
                        color = TextPrimary
                    )
                }
            }
        }

        if (dossier.managementGuidance.isNotBlank()) {
            Spacer(modifier = Modifier.height(8.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .background(TerminalCard)
                    .border(1.dp, TerminalBorder, RoundedCornerShape(8.dp))
                    .padding(8.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.TrendingUp,
                        contentDescription = null,
                        tint = BullishGreen,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "MANAGEMENT GUIDANCE (FY26/FY27)",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = BullishGreen
                    )
                }
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = dossier.managementGuidance,
                    fontSize = 10.sp,
                    lineHeight = 15.sp,
                    color = TextPrimary
                )
            }
        }

        if (dossier.capexPlans.isNotBlank()) {
            Spacer(modifier = Modifier.height(6.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .background(TerminalCard)
                    .border(1.dp, TerminalBorder, RoundedCornerShape(8.dp))
                    .padding(8.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.PrecisionManufacturing,
                        contentDescription = null,
                        tint = AmberGold,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "CAPEX & CAPACITY PIPELINE",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = AmberGold
                    )
                }
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = dossier.capexPlans,
                    fontSize = 10.sp,
                    lineHeight = 15.sp,
                    color = TextPrimary
                )
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        // Dossier Action Links
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            DossierLinkButton(
                title = "Concall Audio",
                subtitle = "MP3 / Recording",
                icon = Icons.Default.Mic,
                onClick = { onOpenLink(dossier.audioUrl) },
                modifier = Modifier.weight(1f)
            )
            DossierLinkButton(
                title = "Transcript PDF",
                subtitle = "Official Minutes",
                icon = Icons.Default.Description,
                onClick = { onOpenLink(dossier.transcriptPdfUrl) },
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(8.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            DossierLinkButton(
                title = "Investor PPT",
                subtitle = "Slide Deck",
                icon = Icons.Default.Slideshow,
                onClick = { onOpenLink(dossier.investorPptUrl) },
                modifier = Modifier.weight(1f)
            )
            DossierLinkButton(
                title = "Annual Report",
                subtitle = "NSE / BSE Filing",
                icon = Icons.Default.AccountBalance,
                onClick = { onOpenLink(dossier.annualReportUrl) },
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(8.dp))

        // Direct 1-Click to Screener.in / NSE
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(TerminalCard)
                .clickable { onOpenLink(dossier.screenerInUrl) }
                .padding(10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.Language, contentDescription = null, tint = CyanRS, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Open on Screener.in ($symbol)", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
            }
            Icon(Icons.Default.OpenInNew, contentDescription = null, tint = CyanRS, modifier = Modifier.size(14.dp))
        }
    }
}

@Composable
private fun DossierLinkButton(
    title: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(TerminalCard)
            .border(1.dp, TerminalBorder, RoundedCornerShape(8.dp))
            .clickable(onClick = onClick)
            .padding(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = CyanRS,
            modifier = Modifier.size(18.dp)
        )
        Spacer(modifier = Modifier.width(8.dp))
        Column {
            Text(text = title, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
            Text(text = subtitle, fontSize = 9.sp, color = TextSecondary)
        }
    }
}

@Composable
private fun InvestmentThesisSection(
    symbol: String,
    savedThesis: ThesisNoteEntity?,
    thesisInput: String,
    catalystsInput: String,
    targetInput: String,
    risksInput: String,
    isEditing: Boolean,
    onThesisChange: (String) -> Unit,
    onCatalystsChange: (String) -> Unit,
    onTargetChange: (String) -> Unit,
    onRisksChange: (String) -> Unit,
    onToggleEdit: () -> Unit,
    onSave: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(TerminalSurface)
            .border(1.dp, TerminalBorder, RoundedCornerShape(12.dp))
            .padding(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "MY INVESTMENT THESIS (PRIVATE)",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 0.8.sp,
                    color = AmberGold
                )
                Text(
                    text = "Custom Research Notes & Catalysts (Persisted Locally)",
                    fontSize = 10.sp,
                    color = TextSecondary
                )
            }

            if (!isEditing && savedThesis != null) {
                IconButton(
                    onClick = onToggleEdit,
                    modifier = Modifier.size(32.dp)
                ) {
                    Icon(Icons.Default.Edit, contentDescription = "Edit Thesis", tint = CyanRS, modifier = Modifier.size(16.dp))
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        if (isEditing) {
            OutlinedTextField(
                value = thesisInput,
                onValueChange = onThesisChange,
                label = { Text("Core Investment Thesis", fontSize = 11.sp) },
                placeholder = { Text("e.g. Market leader in high-growth EMS, margin expansion from smartphone localization...", fontSize = 11.sp) },
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("thesis_input_field"),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = CyanRS,
                    unfocusedBorderColor = TerminalBorder,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary
                ),
                maxLines = 4
            )

            Spacer(modifier = Modifier.height(8.dp))

            OutlinedTextField(
                value = catalystsInput,
                onValueChange = onCatalystsChange,
                label = { Text("Upcoming Catalysts / Order Triggers", fontSize = 11.sp) },
                placeholder = { Text("e.g. PLI scheme incentives disbursement in Q3, new client ramp-up...", fontSize = 11.sp) },
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = CyanRS,
                    unfocusedBorderColor = TerminalBorder,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary
                ),
                maxLines = 2
            )

            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = targetInput,
                    onValueChange = onTargetChange,
                    label = { Text("Target / Valuation", fontSize = 11.sp) },
                    placeholder = { Text("e.g. ₹16,500 (35x FY28)", fontSize = 11.sp) },
                    modifier = Modifier.weight(1f),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = CyanRS,
                        unfocusedBorderColor = TerminalBorder,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    )
                )
                OutlinedTextField(
                    value = risksInput,
                    onValueChange = onRisksChange,
                    label = { Text("Key Risks", fontSize = 11.sp) },
                    placeholder = { Text("e.g. Component supply crunch", fontSize = 11.sp) },
                    modifier = Modifier.weight(1f),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = CyanRS,
                        unfocusedBorderColor = TerminalBorder,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    )
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            Button(
                onClick = onSave,
                colors = ButtonDefaults.buttonColors(containerColor = BullishGreen),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("save_thesis_button")
            ) {
                Icon(Icons.Default.Save, contentDescription = null, tint = TerminalBackground, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Save Thesis & Notes", color = TerminalBackground, fontWeight = FontWeight.Bold)
            }
        } else {
            // View Saved Thesis
            if (savedThesis != null) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(TerminalCard)
                        .padding(10.dp)
                ) {
                    Text(
                        text = "Core Thesis:",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = AmberGold
                    )
                    Text(
                        text = savedThesis.thesisText.ifBlank { "No thesis entered." },
                        fontSize = 12.sp,
                        color = TextPrimary,
                        lineHeight = 18.sp
                    )

                    if (savedThesis.catalysts.isNotBlank()) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text("Catalysts:", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = CyanRS)
                        Text(text = savedThesis.catalysts, fontSize = 11.sp, color = TextSecondary)
                    }

                    if (savedThesis.targetValuation.isNotBlank()) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text("Target / Valuation:", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BullishGreen)
                        Text(text = savedThesis.targetValuation, fontSize = 11.sp, color = TextSecondary)
                    }

                    if (savedThesis.riskFactors.isNotBlank()) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text("Risks:", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BearishRed)
                        Text(text = savedThesis.riskFactors, fontSize = 11.sp, color = TextSecondary)
                    }
                }
            } else {
                Text(
                    text = "No saved research note for this stock yet. Click Edit to record your thesis.",
                    fontSize = 11.sp,
                    color = TextSecondary
                )
            }
        }
    }
}
