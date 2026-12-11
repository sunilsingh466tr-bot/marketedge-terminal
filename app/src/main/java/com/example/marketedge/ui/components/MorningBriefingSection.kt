package com.example.marketedge.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.marketedge.model.*
import com.example.ui.theme.*

/**
 * Bloomberg-style Morning Briefing desk rendered prominently on the Homepage.
 * Synthesizes Today's Market Outlook, Top/Weak Sectors, FII/DII Interpretation,
 * Top Opportunities, Key Risks, and Earnings Highlights automatically.
 */
@Composable
fun MorningBriefingSection(
    briefing: MorningBriefing,
    aiState: BriefingAiState,
    onRefreshBriefing: () -> Unit,
    onSectorClick: (String) -> Unit,
    onStockClick: (String) -> Unit,
    onOpenEarningsTab: () -> Unit,
    onOpenAiCopilot: () -> Unit,
    modifier: Modifier = Modifier
) {
    var isExpanded by remember { mutableStateOf(true) }
    val isGenerating = aiState is BriefingAiState.Generating

    val regimeColor = when (briefing.regime) {
        BriefingRegime.CONSTRUCTIVE -> BullishGreen
        BriefingRegime.SELECTIVE -> AmberGold
        BriefingRegime.CAUTIOUS -> BearishRed
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(MarketRadius.Lg)
            .background(TerminalSurface)
            .border(1.dp, AmberGold.copy(alpha = 0.42f), MarketRadius.Lg)
            .animateContentSize(animationSpec = tween(260, easing = FastOutSlowInEasing))
            .testTag("morning_briefing_section")
    ) {
        // Bloomberg-inspired top accent masthead rule
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(3.dp)
                .background(
                    Brush.horizontalGradient(
                        colors = listOf(AmberGold, CyanRS, BullishGreen)
                    )
                )
        )

        Column(modifier = Modifier.padding(16.dp)) {
            // Editorial Masthead Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(7.dp)
                                .clip(CircleShape)
                                .background(AmberGold)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "MORNING BRIEFING",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Black,
                            letterSpacing = 1.2.sp,
                            color = TextPrimary
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Surface(
                            color = if (briefing.isAiEnhanced) CyanRS.copy(alpha = 0.16f) else AmberGold.copy(alpha = 0.16f),
                            shape = MarketRadius.Sm,
                            border = BorderStroke(
                                1.dp,
                                if (briefing.isAiEnhanced) CyanRS.copy(alpha = 0.4f) else AmberGold.copy(alpha = 0.4f)
                            )
                        ) {
                            Text(
                                text = if (briefing.isAiEnhanced) "AI DESK" else "AUTO-BRIEF",
                                fontSize = 8.sp,
                                fontWeight = FontWeight.Black,
                                fontFamily = FontFamily.Monospace,
                                color = if (briefing.isAiEnhanced) CyanRS else AmberGold,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(3.dp))
                    Text(
                        text = "${briefing.editionLabel} • Updated ${briefing.generatedAtLabel}",
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        color = TextTertiary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(
                        onClick = onRefreshBriefing,
                        enabled = !isGenerating,
                        modifier = Modifier
                            .size(36.dp)
                            .clip(MarketRadius.Sm)
                            .background(TerminalCard)
                            .border(1.dp, CyanRS.copy(alpha = 0.35f), MarketRadius.Sm)
                            .testTag("morning_briefing_ai_refresh")
                    ) {
                        if (isGenerating) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(14.dp),
                                strokeWidth = 2.dp,
                                color = CyanRS
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Default.AutoAwesome,
                                contentDescription = "Regenerate Morning Briefing with AI",
                                tint = CyanRS,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }

                    IconButton(
                        onClick = { isExpanded = !isExpanded },
                        modifier = Modifier
                            .size(36.dp)
                            .clip(MarketRadius.Sm)
                            .background(TerminalCard)
                            .testTag("morning_briefing_expand_toggle")
                    ) {
                        Icon(
                            imageVector = if (isExpanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                            contentDescription = if (isExpanded) "Collapse Morning Briefing" else "Expand Morning Briefing",
                            tint = TextSecondary,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // 1. TODAY'S MARKET OUTLOOK (Hero Editorial Block)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(MarketRadius.Md)
                    .background(
                        Brush.linearGradient(
                            colors = listOf(
                                TerminalCard,
                                regimeColor.copy(alpha = 0.08f)
                            )
                        )
                    )
                    .border(1.dp, regimeColor.copy(alpha = 0.32f), MarketRadius.Md)
                    .padding(12.dp)
            ) {
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        BriefingSubLabel(
                            icon = Icons.Default.WbSunny,
                            title = "TODAY'S MARKET OUTLOOK",
                            tint = AmberGold
                        )
                        StatusPill(
                            label = briefing.regime.label,
                            accentColor = regimeColor,
                            showDot = true
                        )
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    if (isGenerating) {
                        ShimmerSkeletonBox(
                            modifier = Modifier
                                .fillMaxWidth(0.88f)
                                .height(16.dp)
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        ShimmerSkeletonBox(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(12.dp)
                        )
                        Spacer(modifier = Modifier.height(5.dp))
                        ShimmerSkeletonBox(
                            modifier = Modifier
                                .fillMaxWidth(0.72f)
                                .height(12.dp)
                        )
                    } else {
                        Text(
                            text = briefing.outlookHeadline,
                            fontSize = 14.sp,
                            lineHeight = 19.sp,
                            fontWeight = FontWeight.Black,
                            color = TextPrimary,
                            modifier = Modifier.testTag("briefing_outlook_headline")
                        )
                        Spacer(modifier = Modifier.height(5.dp))
                        Text(
                            text = briefing.outlookSummary,
                            fontSize = 12.sp,
                            lineHeight = 18.sp,
                            color = TextSecondary
                        )
                    }
                }
            }

            // Surface AI errors transparently if regeneration fails
            if (aiState is BriefingAiState.Error) {
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MarketRadius.Sm)
                        .background(BearishRed.copy(alpha = 0.10f))
                        .border(1.dp, BearishRed.copy(alpha = 0.35f), MarketRadius.Sm)
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "AI desk note unavailable: ${aiState.message}",
                        fontSize = 10.sp,
                        color = BearishRed,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(
                        onClick = onRefreshBriefing,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                    ) {
                        Text("Retry", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BearishRed)
                    }
                }
            }

            AnimatedVisibility(
                visible = isExpanded,
                enter = fadeIn(tween(220)) + expandVertically(tween(240)),
                exit = fadeOut(tween(180)) + shrinkVertically(tween(200))
            ) {
                Column(modifier = Modifier.padding(top = 12.dp)) {
                    // 2 & 3. TOP SECTORS vs WEAK SECTORS (2-column institutional split)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        SectorSplitColumn(
                            title = "TOP SECTORS",
                            accentColor = BullishGreen,
                            icon = Icons.Default.NorthEast,
                            items = briefing.topSectors,
                            onSectorClick = onSectorClick,
                            modifier = Modifier.weight(1f)
                        )
                        SectorSplitColumn(
                            title = "WEAK SECTORS",
                            accentColor = BearishRed,
                            icon = Icons.Default.SouthEast,
                            items = briefing.weakSectors,
                            onSectorClick = onSectorClick,
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // 4. FII / DII INTERPRETATION
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(MarketRadius.Md)
                            .background(TerminalCard)
                            .border(1.dp, TerminalBorder, MarketRadius.Md)
                            .padding(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            BriefingSubLabel(
                                icon = Icons.Default.AccountBalance,
                                title = "FII / DII INTERPRETATION",
                                tint = CyanRS
                            )
                            StatusPill(
                                label = briefing.fiiDiiStance,
                                accentColor = if (briefing.netInstitutionalCr >= 0) BullishGreen else BearishRed,
                                showDot = false
                            )
                        }

                        Spacer(modifier = Modifier.height(8.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            FlowMiniStat(
                                label = "FII CASH",
                                valueCr = briefing.latestFiiNetCr,
                                modifier = Modifier.weight(1f)
                            )
                            FlowMiniStat(
                                label = "DII CASH",
                                valueCr = briefing.latestDiiNetCr,
                                modifier = Modifier.weight(1f)
                            )
                            FlowMiniStat(
                                label = "NET CUSHION",
                                valueCr = briefing.netInstitutionalCr,
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Spacer(modifier = Modifier.height(8.dp))

                        if (isGenerating) {
                            ShimmerSkeletonBox(modifier = Modifier.fillMaxWidth().height(12.dp))
                            Spacer(modifier = Modifier.height(4.dp))
                            ShimmerSkeletonBox(modifier = Modifier.fillMaxWidth(0.78f).height(12.dp))
                        } else {
                            Text(
                                text = briefing.fiiDiiInterpretation,
                                fontSize = 11.sp,
                                lineHeight = 17.sp,
                                color = TextSecondary
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // 5. TOP OPPORTUNITIES
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(MarketRadius.Md)
                            .background(TerminalCard)
                            .border(1.dp, BullishGreen.copy(alpha = 0.25f), MarketRadius.Md)
                            .padding(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            BriefingSubLabel(
                                icon = Icons.Default.Bolt,
                                title = "TOP OPPORTUNITIES",
                                tint = BullishGreen
                            )
                            Text(
                                text = "Tap setup to inspect",
                                fontSize = 9.sp,
                                color = TextTertiary
                            )
                        }

                        Spacer(modifier = Modifier.height(8.dp))

                        Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                            briefing.topOpportunities.forEach { opp ->
                                val isPositive = opp.changePercent >= 0
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(MarketRadius.Sm)
                                        .background(TerminalSurface)
                                        .border(1.dp, TerminalBorder, MarketRadius.Sm)
                                        .clickable { onStockClick(opp.symbol) }
                                        .padding(horizontal = 10.dp, vertical = 8.dp)
                                        .testTag("briefing_opportunity_${opp.symbol}"),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(
                                                text = opp.symbol,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Black,
                                                fontFamily = FontFamily.Monospace,
                                                color = TextPrimary
                                            )
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Box(
                                                modifier = Modifier
                                                    .clip(RoundedCornerShape(4.dp))
                                                    .background(BullishGreen.copy(alpha = 0.14f))
                                                    .padding(horizontal = 5.dp, vertical = 2.dp)
                                            ) {
                                                Text(
                                                    text = opp.setupTag,
                                                    fontSize = 8.sp,
                                                    fontWeight = FontWeight.Black,
                                                    color = BullishGreen
                                                )
                                            }
                                        }
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = opp.rationale,
                                            fontSize = 10.sp,
                                            fontFamily = FontFamily.Monospace,
                                            color = TextSecondary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }

                                    Spacer(modifier = Modifier.width(8.dp))

                                    Column(horizontalAlignment = Alignment.End) {
                                        Text(
                                            text = "₹${String.format("%,.0f", opp.price)}",
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = FontFamily.Monospace,
                                            color = TextPrimary
                                        )
                                        Text(
                                            text = "${if (isPositive) "+" else ""}${String.format("%.2f", opp.changePercent)}%",
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = FontFamily.Monospace,
                                            color = if (isPositive) BullishGreen else BearishRed
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // 6. KEY RISKS
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(MarketRadius.Md)
                            .background(TerminalCard)
                            .border(1.dp, BearishRed.copy(alpha = 0.25f), MarketRadius.Md)
                            .padding(12.dp)
                    ) {
                        BriefingSubLabel(
                            icon = Icons.Default.WarningAmber,
                            title = "KEY RISKS & WATCHPOINTS",
                            tint = BearishRed
                        )

                        Spacer(modifier = Modifier.height(8.dp))

                        if (isGenerating) {
                            repeat(2) {
                                ShimmerSkeletonBox(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(34.dp)
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                            }
                        } else {
                            Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                briefing.keyRisks.forEach { risk ->
                                    val riskColor = when (risk.severity) {
                                        RiskSeverity.HIGH -> BearishRed
                                        RiskSeverity.MEDIUM -> AmberGold
                                        RiskSeverity.WATCH -> CyanRS
                                    }
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(MarketRadius.Sm)
                                            .background(TerminalSurface)
                                            .border(1.dp, riskColor.copy(alpha = 0.28f), MarketRadius.Sm)
                                            .padding(horizontal = 10.dp, vertical = 8.dp),
                                        verticalAlignment = Alignment.Top
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .padding(top = 2.dp)
                                                .clip(RoundedCornerShape(4.dp))
                                                .background(riskColor.copy(alpha = 0.16f))
                                                .padding(horizontal = 5.dp, vertical = 2.dp)
                                        ) {
                                            Text(
                                                text = risk.severity.label,
                                                fontSize = 8.sp,
                                                fontWeight = FontWeight.Black,
                                                fontFamily = FontFamily.Monospace,
                                                color = riskColor
                                            )
                                        }
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = risk.title,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = TextPrimary
                                            )
                                            Spacer(modifier = Modifier.height(2.dp))
                                            Text(
                                                text = risk.detail,
                                                fontSize = 10.sp,
                                                lineHeight = 15.sp,
                                                color = TextSecondary
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // 7. EARNINGS HIGHLIGHTS
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(MarketRadius.Md)
                            .background(TerminalCard)
                            .border(1.dp, TerminalBorder, MarketRadius.Md)
                            .padding(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            BriefingSubLabel(
                                icon = Icons.Default.Assessment,
                                title = "EARNINGS HIGHLIGHTS",
                                tint = PurpleMA
                            )
                            Text(
                                text = "Full Radar →",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = CyanRS,
                                modifier = Modifier
                                    .clip(MarketRadius.Sm)
                                    .clickable { onOpenEarningsTab() }
                                    .padding(horizontal = 4.dp, vertical = 2.dp)
                                    .testTag("briefing_open_earnings_radar")
                            )
                        }

                        Spacer(modifier = Modifier.height(6.dp))

                        Text(
                            text = briefing.earningsSummary,
                            fontSize = 11.sp,
                            lineHeight = 16.sp,
                            color = TextSecondary
                        )

                        Spacer(modifier = Modifier.height(8.dp))

                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            briefing.earningsHighlights.forEach { item ->
                                val reaction = item.reactionPercent
                                val badgeColor = when {
                                    item.isUpcoming -> CyanRS
                                    (reaction ?: 0.0) >= 0 -> BullishGreen
                                    else -> BearishRed
                                }
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(MarketRadius.Sm)
                                        .background(TerminalSurface)
                                        .border(1.dp, TerminalBorder, MarketRadius.Sm)
                                        .clickable { onStockClick(item.symbol) }
                                        .padding(horizontal = 10.dp, vertical = 7.dp)
                                        .testTag("briefing_earnings_${item.symbol}"),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(
                                                text = item.symbol,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Black,
                                                fontFamily = FontFamily.Monospace,
                                                color = TextPrimary
                                            )
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text(
                                                text = item.badge,
                                                fontSize = 8.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = badgeColor
                                            )
                                        }
                                        Text(
                                            text = item.headline,
                                            fontSize = 10.sp,
                                            color = TextSecondary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }

                                    if (reaction != null) {
                                        Text(
                                            text = "${if (reaction >= 0) "+" else ""}${String.format("%.1f", reaction)}%",
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Black,
                                            fontFamily = FontFamily.Monospace,
                                            color = if (reaction >= 0) BullishGreen else BearishRed
                                        )
                                    } else {
                                        Icon(
                                            imageVector = Icons.Default.Schedule,
                                            contentDescription = "Upcoming earnings",
                                            tint = CyanRS,
                                            modifier = Modifier.size(14.dp)
                                        )
                                    }
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        // Deep-dive AI Copilot Footer CTA
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(MarketRadius.Sm)
                                .background(CyanRS.copy(alpha = 0.10f))
                                .border(1.dp, CyanRS.copy(alpha = 0.30f), MarketRadius.Sm)
                                .clickable { onOpenAiCopilot() }
                                .padding(horizontal = 10.dp, vertical = 8.dp)
                                .testTag("briefing_ask_ai_cta"),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Default.AutoAwesome,
                                    contentDescription = null,
                                    tint = CyanRS,
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "Interrogate today's briefing in AI Research Copilot",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = CyanRS
                                )
                            }
                            Icon(
                                imageVector = Icons.Default.ChevronRight,
                                contentDescription = null,
                                tint = CyanRS,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BriefingSubLabel(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    tint: Color
) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(13.dp)
        )
        Spacer(modifier = Modifier.width(5.dp))
        Text(
            text = title,
            fontSize = 10.sp,
            fontWeight = FontWeight.Black,
            letterSpacing = 0.7.sp,
            color = TextSecondary
        )
    }
}

@Composable
private fun SectorSplitColumn(
    title: String,
    accentColor: Color,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    items: List<BriefingSectorItem>,
    onSectorClick: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(MarketRadius.Md)
            .background(TerminalCard)
            .border(1.dp, accentColor.copy(alpha = 0.28f), MarketRadius.Md)
            .padding(10.dp)
    ) {
        BriefingSubLabel(icon = icon, title = title, tint = accentColor)
        Spacer(modifier = Modifier.height(8.dp))
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            items.forEach { sector ->
                val isPos = sector.avgChangePercent >= 0
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MarketRadius.Sm)
                        .background(TerminalSurface)
                        .border(1.dp, TerminalBorder, MarketRadius.Sm)
                        .clickable { onSectorClick(sector.sector) }
                        .padding(horizontal = 8.dp, vertical = 6.dp)
                        .testTag("briefing_sector_${sector.sector.replace(" ", "_")}")
                ) {
                    Text(
                        text = sector.sector,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${if (isPos) "+" else ""}${String.format("%.2f", sector.avgChangePercent)}%",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Black,
                            fontFamily = FontFamily.Monospace,
                            color = if (isPos) BullishGreen else BearishRed
                        )
                        Text(
                            text = "RS ${sector.avgRsScore}",
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = CyanRS
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun FlowMiniStat(
    label: String,
    valueCr: Double,
    modifier: Modifier = Modifier
) {
    val isPos = valueCr >= 0
    Column(
        modifier = modifier
            .clip(MarketRadius.Sm)
            .background(TerminalSurface)
            .border(1.dp, TerminalBorder, MarketRadius.Sm)
            .padding(horizontal = 8.dp, vertical = 6.dp)
    ) {
        Text(
            text = label,
            fontSize = 8.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.5.sp,
            color = TextTertiary
        )
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = "${if (isPos) "+" else ""}₹${String.format("%,.0f", valueCr)} Cr",
            fontSize = 11.sp,
            fontWeight = FontWeight.Black,
            fontFamily = FontFamily.Monospace,
            color = if (isPos) BullishGreen else BearishRed,
            maxLines = 1
        )
    }
}
