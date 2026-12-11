package com.example.marketedge.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.marketedge.model.ScreenerStock
import com.example.ui.theme.*

data class SectorHeatTile(
    val sector: String,
    val stockCount: Int,
    val avgChangePercent: Double,
    val avgRsScore: Int,
    val leaderSymbol: String
)

/**
 * Visual Sector Strength Heatmap for the MarketEdge Dashboard.
 * Tiles are tinted by daily return & RS leadership; tapping any sector opens the Screener filtered to it.
 */
@Composable
fun SectorStrengthHeatmap(
    stocks: List<ScreenerStock>,
    onSectorClick: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val sectorTiles = remember(stocks) {
        stocks.groupBy { it.sector }
            .map { (sector, list) ->
                SectorHeatTile(
                    sector = sector,
                    stockCount = list.size,
                    avgChangePercent = list.map { it.changePercent }.average(),
                    avgRsScore = list.map { it.rsScore }.average().toInt(),
                    leaderSymbol = list.maxByOrNull { it.rsScore }?.symbol ?: ""
                )
            }
            .sortedByDescending { it.avgRsScore }
            .take(9)
    }

    if (sectorTiles.isEmpty()) return

    TerminalCardContainer(modifier = modifier) {
        TerminalSectionHeader(
            title = "SECTOR STRENGTH HEATMAP",
            subtitle = "Tap any sector tile to drill down into RS leaders",
            trailing = {
                StatusPill(label = "${sectorTiles.size} SECTORS", accentColor = CyanRS, showDot = false)
            }
        )

        Spacer(modifier = Modifier.height(MarketSpacing.Md))

        val rows = sectorTiles.chunked(3)
        Column(verticalArrangement = Arrangement.spacedBy(MarketSpacing.Sm)) {
            rows.forEach { rowTiles ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(MarketSpacing.Sm)
                ) {
                    rowTiles.forEach { tile ->
                        SectorHeatTileCell(
                            tile = tile,
                            onClick = { onSectorClick(tile.sector) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    repeat(3 - rowTiles.size) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
private fun SectorHeatTileCell(
    tile: SectorHeatTile,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val (bgColor, borderColor, changeColor) = heatColorsFor(tile.avgChangePercent)

    Column(
        modifier = modifier
            .height(86.dp)
            .clip(MarketRadius.Md)
            .background(bgColor)
            .border(1.dp, borderColor, MarketRadius.Md)
            .clickable(onClick = onClick)
            .padding(horizontal = 9.dp, vertical = 8.dp)
            .testTag("sector_heatmap_tile_${tile.sector.replace(" ", "_")}"),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = tile.sector,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                color = TextPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
        }

        Column {
            Text(
                text = "${if (tile.avgChangePercent >= 0) "+" else ""}${String.format("%.2f", tile.avgChangePercent)}%",
                fontSize = 14.sp,
                fontWeight = FontWeight.Black,
                fontFamily = FontFamily.Monospace,
                color = changeColor
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "RS ${tile.avgRsScore}",
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = CyanRS
                )
                Text(
                    text = tile.leaderSymbol,
                    fontSize = 9.sp,
                    fontFamily = FontFamily.Monospace,
                    color = TextSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

/**
 * Alternative Visual Heatmap Grid for the RS Screener (Cards / Table / Heatmap).
 */
@Composable
fun ScreenerStockHeatmapGrid(
    stocks: List<ScreenerStock>,
    onStockClick: (ScreenerStock) -> Unit,
    modifier: Modifier = Modifier
) {
    val rows = remember(stocks) { stocks.chunked(3) }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(MarketSpacing.Sm)
    ) {
        rows.forEach { rowItems ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(MarketSpacing.Sm)
            ) {
                rowItems.forEach { stock ->
                    val (bgColor, borderColor, changeColor) = heatColorsFor(stock.changePercent)
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .height(94.dp)
                            .clip(MarketRadius.Md)
                            .background(bgColor)
                            .border(
                                width = if (stock.rsScore >= 95) 1.5.dp else 1.dp,
                                color = if (stock.rsScore >= 95) BullishGreen else borderColor,
                                shape = MarketRadius.Md
                            )
                            .clickable { onStockClick(stock) }
                            .padding(8.dp)
                            .testTag("screener_heatmap_tile_${stock.symbol}"),
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = stock.symbol,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Black,
                                fontFamily = FontFamily.Monospace,
                                color = TextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(TerminalSurface.copy(alpha = 0.75f))
                                    .padding(horizontal = 4.dp, vertical = 1.dp)
                            ) {
                                Text(
                                    text = "${stock.rsScore}",
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Black,
                                    fontFamily = FontFamily.Monospace,
                                    color = if (stock.rsScore >= 95) BullishGreenGlow else CyanRS
                                )
                            }
                        }

                        Column {
                            Text(
                                text = "${if (stock.changePercent >= 0) "+" else ""}${String.format("%.2f", stock.changePercent)}%",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Black,
                                fontFamily = FontFamily.Monospace,
                                color = changeColor
                            )
                            Text(
                                text = "₹${String.format("%,.0f", stock.currentPrice)}",
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace,
                                color = TextSecondary
                            )
                            Text(
                                text = "${String.format("%.1f", stock.volumeMultiplier)}x Vol",
                                fontSize = 8.sp,
                                color = if (stock.volumeMultiplier >= 2.0f) AmberGold else TextTertiary
                            )
                        }
                    }
                }
                repeat(3 - rowItems.size) {
                    Spacer(modifier = Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun heatColorsFor(changePercent: Double): Triple<Color, Color, Color> {
    return when {
        changePercent >= 2.0 -> Triple(
            BullishGreen.copy(alpha = 0.24f),
            BullishGreen.copy(alpha = 0.55f),
            BullishGreen
        )
        changePercent >= 0.0 -> Triple(
            BullishGreen.copy(alpha = 0.12f),
            BullishGreen.copy(alpha = 0.30f),
            BullishGreen
        )
        changePercent <= -1.5 -> Triple(
            BearishRed.copy(alpha = 0.24f),
            BearishRed.copy(alpha = 0.55f),
            BearishRed
        )
        else -> Triple(
            BearishRed.copy(alpha = 0.12f),
            BearishRed.copy(alpha = 0.30f),
            BearishRed
        )
    }
}
