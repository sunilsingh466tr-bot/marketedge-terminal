package com.example.marketedge.ui.components

import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.marketedge.data.local.SavedScreenerEntity
import com.example.ui.theme.*

@Composable
fun SavedScreenersBar(
    savedScreeners: List<SavedScreenerEntity>,
    onApplySaved: (SavedScreenerEntity) -> Unit,
    onDeleteSaved: (Long) -> Unit,
    onOpenSaveDialog: () -> Unit,
    modifier: Modifier = Modifier
) {
    LazyRow(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        item {
            Surface(
                color = CyanRS.copy(alpha = 0.14f),
                shape = MarketRadius.Pill,
                border = BorderStroke(1.dp, CyanRS.copy(alpha = 0.45f)),
                modifier = Modifier
                    .clickable { onOpenSaveDialog() }
                    .testTag("screener_save_current_button")
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.BookmarkAdd,
                        contentDescription = "Save current screener",
                        tint = CyanRS,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(
                        text = "Save Screen",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = CyanRS
                    )
                }
            }
        }

        items(savedScreeners, key = { it.id }) { saved ->
            Row(
                modifier = Modifier
                    .clip(MarketRadius.Pill)
                    .background(TerminalCard)
                    .border(1.dp, TerminalBorder, MarketRadius.Pill)
                    .clickable { onApplySaved(saved) }
                    .padding(start = 10.dp, end = 6.dp, top = 5.dp, bottom = 5.dp)
                    .testTag("saved_screener_chip_${saved.id}"),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Default.Bookmark,
                    contentDescription = null,
                    tint = AmberGold,
                    modifier = Modifier.size(13.dp)
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = saved.name,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.width(4.dp))
                Icon(
                    imageVector = Icons.Default.Close,
                    contentDescription = "Delete saved screener ${saved.name}",
                    tint = TextTertiary,
                    modifier = Modifier
                        .size(15.dp)
                        .clickable { onDeleteSaved(saved.id) }
                        .testTag("delete_saved_screener_${saved.id}")
                )
            }
        }
    }
}

@Composable
fun AdvancedScreenerFilterPanel(
    visible: Boolean,
    minRsFilter: Int,
    marketCapFilter: String,
    minVolumeFilter: Float,
    watchlistOnly: Boolean,
    onMinRsChange: (Int) -> Unit,
    onMarketCapChange: (String) -> Unit,
    onMinVolumeChange: (Float) -> Unit,
    onWatchlistOnlyChange: (Boolean) -> Unit,
    onResetAll: () -> Unit,
    modifier: Modifier = Modifier
) {
    AnimatedVisibility(visible = visible, modifier = modifier) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 8.dp)
                .clip(MarketRadius.Md)
                .background(TerminalSurface)
                .border(1.dp, CyanRS.copy(alpha = 0.35f), MarketRadius.Md)
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "ADVANCED FILTERS",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 0.6.sp,
                    color = CyanRS
                )
                Text(
                    text = "Reset All",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = BearishRed,
                    modifier = Modifier
                        .clickable { onResetAll() }
                        .testTag("screener_reset_advanced_filters")
                )
            }

            // Min RS Score
            Column {
                Text("Minimum RS Rank", fontSize = 10.sp, color = TextSecondary)
                Spacer(modifier = Modifier.height(4.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(0 to "Any", 70 to "RS ≥ 70", 85 to "RS ≥ 85", 95 to "RS ≥ 95").forEach { (value, label) ->
                        FilterOptionChip(
                            label = label,
                            selected = minRsFilter == value,
                            onClick = { onMinRsChange(value) },
                            tag = "adv_min_rs_$value"
                        )
                    }
                }
            }

            // Market Cap Category
            Column {
                Text("Market Cap Tier", fontSize = 10.sp, color = TextSecondary)
                Spacer(modifier = Modifier.height(4.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("All", "Large-Cap", "Mid-Cap", "Small-Cap").forEach { cap ->
                        FilterOptionChip(
                            label = cap,
                            selected = marketCapFilter == cap,
                            onClick = { onMarketCapChange(cap) },
                            tag = "adv_cap_$cap"
                        )
                    }
                }
            }

            // Volume Surge + Watchlist Only
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text("Volume Surge", fontSize = 10.sp, color = TextSecondary)
                    Spacer(modifier = Modifier.height(4.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(0f to "Any", 1.5f to "≥ 1.5x", 2.0f to "≥ 2x").forEach { (vol, label) ->
                            FilterOptionChip(
                                label = label,
                                selected = minVolumeFilter == vol,
                                onClick = { onMinVolumeChange(vol) },
                                tag = "adv_vol_$vol"
                            )
                        }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Watchlist Only", fontSize = 10.sp, color = TextSecondary)
                    Spacer(modifier = Modifier.width(6.dp))
                    Switch(
                        checked = watchlistOnly,
                        onCheckedChange = onWatchlistOnlyChange,
                        modifier = Modifier.testTag("adv_watchlist_only_switch")
                    )
                }
            }
        }
    }
}

@Composable
private fun FilterOptionChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    tag: String
) {
    Box(
        modifier = Modifier
            .clip(MarketRadius.Sm)
            .background(if (selected) CyanRSDark else TerminalCard)
            .border(1.dp, if (selected) CyanRS else TerminalBorder, MarketRadius.Sm)
            .clickable(onClick = onClick)
            .padding(horizontal = 9.dp, vertical = 5.dp)
            .testTag(tag)
    ) {
        Text(
            text = label,
            fontSize = 10.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
            color = if (selected) CyanRS else TextSecondary
        )
    }
}

@Composable
fun SaveScreenerDialog(
    onSave: (String) -> Unit,
    onDismiss: () -> Unit
) {
    var screenName by remember { mutableStateOf("") }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = MarketRadius.Lg,
            color = TerminalSurface,
            border = BorderStroke(1.dp, CyanRS.copy(alpha = 0.5f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "Save Custom Screener",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "Saves your current preset, sector, RS/cap/volume thresholds, and sort order for 1-tap access.",
                    fontSize = 11.sp,
                    color = TextSecondary
                )
                Spacer(modifier = Modifier.height(12.dp))
                OutlinedTextField(
                    value = screenName,
                    onValueChange = { screenName = it },
                    label = { Text("Screener Name", fontSize = 11.sp) },
                    placeholder = { Text("e.g. Midcap RS95 Breakouts", fontSize = 12.sp) },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("save_screener_name_input"),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = CyanRS,
                        unfocusedBorderColor = TerminalBorder,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    )
                )
                Spacer(modifier = Modifier.height(14.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(onClick = onDismiss) {
                        Text("Cancel", color = TextSecondary)
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Button(
                        onClick = {
                            if (screenName.isNotBlank()) {
                                onSave(screenName)
                                onDismiss()
                            }
                        },
                        enabled = screenName.isNotBlank(),
                        colors = ButtonDefaults.buttonColors(containerColor = CyanRS),
                        modifier = Modifier.testTag("confirm_save_screener_button")
                    ) {
                        Text("Save", fontWeight = FontWeight.Bold, color = TerminalSurface)
                    }
                }
            }
        }
    }
}
