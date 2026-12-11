package com.example.marketedge.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.marketedge.data.local.DashboardWidgetId
import com.example.marketedge.data.local.DashboardWidgetItem
import com.example.ui.theme.*

/**
 * Animated diagonal shimmer brush tailored for Dark and Light MarketEdge themes.
 */
@Composable
fun rememberShimmerBrush(): Brush {
    val transition = rememberInfiniteTransition(label = "shimmer_transition")
    val translateAnim by transition.animateFloat(
        initialValue = 0f,
        targetValue = 900f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1150, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmer_offset"
    )

    val base = TerminalCardElevated
    val highlight = TerminalBorder.copy(alpha = 0.85f)
    return Brush.linearGradient(
        colors = listOf(base, highlight, base),
        start = Offset(translateAnim - 260f, 0f),
        end = Offset(translateAnim, 240f)
    )
}

@Composable
fun ShimmerSkeletonBox(
    modifier: Modifier = Modifier,
    shape: RoundedCornerShape = MarketRadius.Sm
) {
    Box(
        modifier = modifier
            .clip(shape)
            .background(rememberShimmerBrush())
    )
}

/**
 * Structural skeleton card displayed while market data or pipeline sync is refreshing.
 */
@Composable
fun DashboardCardSkeleton(
    titleLines: Int = 2,
    modifier: Modifier = Modifier
) {
    TerminalCardContainer(modifier = modifier.testTag("dashboard_skeleton_card")) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                ShimmerSkeletonBox(modifier = Modifier.fillMaxWidth(0.45f).height(13.dp))
                Spacer(modifier = Modifier.height(6.dp))
                ShimmerSkeletonBox(modifier = Modifier.fillMaxWidth(0.68f).height(10.dp))
            }
            ShimmerSkeletonBox(
                modifier = Modifier.width(64.dp).height(22.dp),
                shape = MarketRadius.Pill
            )
        }
        Spacer(modifier = Modifier.height(14.dp))
        repeat(titleLines) {
            ShimmerSkeletonBox(modifier = Modifier.fillMaxWidth().height(12.dp))
            Spacer(modifier = Modifier.height(8.dp))
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            repeat(3) {
                ShimmerSkeletonBox(
                    modifier = Modifier.weight(1f).height(52.dp),
                    shape = MarketRadius.Md
                )
            }
        }
    }
}

/**
 * Polished empty state with layered icon halo, contextual guidance, and actionable CTAs.
 */
@Composable
fun TerminalEmptyState(
    icon: ImageVector,
    title: String,
    subtitle: String,
    accentColor: Color = CyanRS,
    primaryActionLabel: String? = null,
    onPrimaryAction: (() -> Unit)? = null,
    secondaryActionLabel: String? = null,
    onSecondaryAction: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    TerminalCardContainer(
        modifier = modifier.testTag("terminal_empty_state"),
        borderColor = accentColor.copy(alpha = 0.28f),
        contentPadding = PaddingValues(horizontal = 24.dp, vertical = 32.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .clip(CircleShape)
                    .background(accentColor.copy(alpha = 0.12f))
                    .border(1.dp, accentColor.copy(alpha = 0.35f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accentColor,
                    modifier = Modifier.size(30.dp)
                )
            }

            Spacer(modifier = Modifier.height(14.dp))

            Text(
                text = title,
                fontSize = 15.sp,
                fontWeight = FontWeight.Black,
                color = TextPrimary,
                textAlign = TextAlign.Center
            )

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = subtitle,
                fontSize = 12.sp,
                lineHeight = 18.sp,
                color = TextSecondary,
                textAlign = TextAlign.Center,
                modifier = Modifier.widthIn(max = 360.dp)
            )

            if (primaryActionLabel != null && onPrimaryAction != null) {
                Spacer(modifier = Modifier.height(16.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = onPrimaryAction,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = accentColor,
                            contentColor = TerminalSurface
                        ),
                        shape = MarketRadius.Md,
                        modifier = Modifier
                            .heightIn(min = 42.dp)
                            .testTag("empty_state_primary_action")
                    ) {
                        Text(
                            text = primaryActionLabel,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    if (secondaryActionLabel != null && onSecondaryAction != null) {
                        OutlinedButton(
                            onClick = onSecondaryAction,
                            border = BorderStroke(1.dp, TerminalBorder),
                            shape = MarketRadius.Md,
                            modifier = Modifier
                                .heightIn(min = 42.dp)
                                .testTag("empty_state_secondary_action")
                        ) {
                            Text(
                                text = secondaryActionLabel,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = TextPrimary
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Interactive Dashboard Customization Dialog allowing users to show/hide widgets,
 * reorder sections up/down, apply presets, and switch Dark/Light mode.
 */
@Composable
fun DashboardCustomizeDialog(
    widgets: List<DashboardWidgetItem>,
    isDarkTheme: Boolean,
    onToggleWidget: (DashboardWidgetId) -> Unit,
    onMoveWidget: (DashboardWidgetId, Int) -> Unit,
    onApplyPresetCompact: () -> Unit,
    onResetDefault: () -> Unit,
    onToggleTheme: () -> Unit,
    onDismiss: () -> Unit
) {
    val enabledCount = widgets.count { it.isVisible }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .clip(MarketRadius.Lg)
                .border(1.dp, CyanRS.copy(alpha = 0.5f), MarketRadius.Lg)
                .testTag("dashboard_customize_dialog"),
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
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "CUSTOMIZE DASHBOARD",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Black,
                            letterSpacing = 0.8.sp,
                            color = TextPrimary
                        )
                        Text(
                            text = "$enabledCount of ${widgets.size} widgets visible • Drag order via arrows",
                            fontSize = 10.sp,
                            color = TextSecondary
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .size(36.dp)
                            .testTag("customize_dialog_close")
                    ) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextSecondary, modifier = Modifier.size(18.dp))
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                // Quick Appearance + Layout Presets Bar
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MarketRadius.Md)
                        .background(TerminalCard)
                        .border(1.dp, TerminalBorder, MarketRadius.Md)
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = if (isDarkTheme) Icons.Default.DarkMode else Icons.Default.LightMode,
                            contentDescription = null,
                            tint = AmberGold,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Column {
                            Text(
                                text = if (isDarkTheme) "Obsidian Dark Mode" else "Clean Light Mode",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary
                            )
                            Text(
                                text = "Shortcut: Press T",
                                fontSize = 9.sp,
                                fontFamily = FontFamily.Monospace,
                                color = TextTertiary
                            )
                        }
                    }

                    Switch(
                        checked = isDarkTheme,
                        onCheckedChange = { onToggleTheme() },
                        modifier = Modifier.testTag("customize_theme_switch")
                    )
                }

                Spacer(modifier = Modifier.height(8.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onApplyPresetCompact,
                        border = BorderStroke(1.dp, CyanRS.copy(alpha = 0.45f)),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                        modifier = Modifier
                            .weight(1f)
                            .testTag("customize_preset_compact")
                    ) {
                        Text("Focus Desk", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = CyanRS)
                    }
                    OutlinedButton(
                        onClick = onResetDefault,
                        border = BorderStroke(1.dp, TerminalBorder),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                        modifier = Modifier
                            .weight(1f)
                            .testTag("customize_preset_reset")
                    ) {
                        Text("Full Default", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                // Widget Toggle & Reorder List
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 340.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    itemsIndexed(widgets, key = { _, item -> item.id.name }) { index, item ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(MarketRadius.Md)
                                .background(TerminalCard)
                                .border(
                                    1.dp,
                                    if (item.isVisible) CyanRS.copy(alpha = 0.25f) else TerminalBorder,
                                    MarketRadius.Md
                                )
                                .padding(horizontal = 10.dp, vertical = 7.dp)
                                .testTag("customize_widget_row_${item.id.name}"),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = item.id.title,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (item.isVisible) TextPrimary else TextTertiary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = item.id.description,
                                    fontSize = 10.sp,
                                    color = TextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }

                            IconButton(
                                onClick = { onMoveWidget(item.id, -1) },
                                enabled = index > 0,
                                modifier = Modifier.size(30.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.KeyboardArrowUp,
                                    contentDescription = "Move ${item.id.title} up",
                                    tint = if (index > 0) TextSecondary else TextTertiary.copy(alpha = 0.35f),
                                    modifier = Modifier.size(18.dp)
                                )
                            }

                            IconButton(
                                onClick = { onMoveWidget(item.id, 1) },
                                enabled = index < widgets.lastIndex,
                                modifier = Modifier.size(30.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.KeyboardArrowDown,
                                    contentDescription = "Move ${item.id.title} down",
                                    tint = if (index < widgets.lastIndex) TextSecondary else TextTertiary.copy(alpha = 0.35f),
                                    modifier = Modifier.size(18.dp)
                                )
                            }

                            Spacer(modifier = Modifier.width(4.dp))

                            Switch(
                                checked = item.isVisible,
                                onCheckedChange = { onToggleWidget(item.id) },
                                modifier = Modifier.testTag("customize_switch_${item.id.name}")
                            )
                        }
                    }
                }
            }
        }
    }
}

data class ShortcutCommandItem(
    val keysLabel: String,
    val title: String,
    val subtitle: String,
    val onExecute: () -> Unit
)

/**
 * Bloomberg-style Keyboard Shortcuts Guide & Interactive Command Palette.
 * Supports hardware keyboards AND 1-tap execution on touchscreens.
 */
@Composable
fun KeyboardShortcutsDialog(
    commands: List<ShortcutCommandItem>,
    onDismiss: () -> Unit
) {
    Dialog(onDismissRequest = onDismiss) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .clip(MarketRadius.Lg)
                .border(1.dp, AmberGold.copy(alpha = 0.5f), MarketRadius.Lg)
                .testTag("keyboard_shortcuts_dialog"),
            color = TerminalSurface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.Keyboard,
                            contentDescription = null,
                            tint = AmberGold,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Column {
                            Text(
                                text = "KEYBOARD SHORTCUTS & COMMANDS",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Black,
                                letterSpacing = 0.6.sp,
                                color = TextPrimary
                            )
                            Text(
                                text = "Press keys on hardware keyboard or tap any command",
                                fontSize = 10.sp,
                                color = TextSecondary
                            )
                        }
                    }
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .size(36.dp)
                            .testTag("shortcuts_dialog_close")
                    ) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextSecondary, modifier = Modifier.size(18.dp))
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 360.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    itemsIndexed(commands, key = { idx, item -> "${idx}_${item.keysLabel}" }) { _, item ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(MarketRadius.Sm)
                                .background(TerminalCard)
                                .border(1.dp, TerminalBorder, MarketRadius.Sm)
                                .clickable {
                                    onDismiss()
                                    item.onExecute()
                                }
                                .padding(horizontal = 10.dp, vertical = 9.dp)
                                .testTag("shortcut_row_${item.keysLabel.replace(" ", "_")}"),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = item.title,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary
                                )
                                Text(
                                    text = item.subtitle,
                                    fontSize = 10.sp,
                                    color = TextSecondary
                                )
                            }
                            Spacer(modifier = Modifier.width(8.dp))
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(TerminalSurface)
                                    .border(1.dp, AmberGold.copy(alpha = 0.45f), RoundedCornerShape(6.dp))
                                    .padding(horizontal = 8.dp, vertical = 4.dp)
                            ) {
                                Text(
                                    text = item.keysLabel,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Black,
                                    fontFamily = FontFamily.Monospace,
                                    color = AmberGold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
