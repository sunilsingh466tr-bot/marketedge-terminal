package com.example.marketedge.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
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
import androidx.compose.ui.window.DialogProperties
import com.example.marketedge.data.local.CachedSnapshotEntity
import com.example.marketedge.data.local.PipelineAuditLogEntity
import com.example.marketedge.data.pipeline.CronSchedule
import com.example.marketedge.data.pipeline.PipelineStage
import com.example.marketedge.data.pipeline.PipelineStatusState
import com.example.ui.theme.*
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Compact Pipeline Freshness, Cron Schedule & Validation Monitor Strip displayed on the Dashboard.
 */
@Composable
fun PipelineStatusStrip(
    status: PipelineStatusState,
    onRunNow: () -> Unit,
    onOpenMonitor: () -> Unit,
    modifier: Modifier = Modifier
) {
    val timeFormatter = remember { SimpleDateFormat("HH:mm:ss", Locale.ENGLISH) }
    val lastSyncLabel = timeFormatter.format(Date(status.lastRunTimestampMs))
    val healthColor = when {
        status.isUsingCachedFallback -> AmberGold
        status.isRunning -> CyanRS
        status.lastValidationReport?.isHealthy == false -> AmberGold
        else -> BullishGreen
    }
    val statusText = when {
        status.isRunning -> status.currentStage.label
        status.isUsingCachedFallback -> "Cached Fallback Active"
        else -> status.lastValidationReport?.scoreLabel ?: "Validated"
    }

    Surface(
        color = TerminalSurface,
        shape = MarketRadius.Md,
        border = BorderStroke(1.dp, healthColor.copy(alpha = 0.35f)),
        modifier = modifier
            .fillMaxWidth()
            .clickable { onOpenMonitor() }
            .testTag("pipeline_status_strip")
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                if (status.isRunning) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(14.dp),
                        strokeWidth = 2.dp,
                        color = CyanRS
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .size(9.dp)
                            .clip(CircleShape)
                            .background(healthColor)
                    )
                }
                Spacer(modifier = Modifier.width(8.dp))
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "DATA PIPELINE",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Black,
                            letterSpacing = 0.6.sp,
                            color = TextPrimary
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        StatusPill(
                            label = if (status.isCronEnabled) "CRON ${status.schedule.shortLabel}" else "PAUSED",
                            accentColor = if (status.isCronEnabled) CyanRS else TextSecondary,
                            showDot = false
                        )
                    }
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "$statusText • Synced $lastSyncLabel",
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        color = TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                IconButton(
                    onClick = onRunNow,
                    enabled = !status.isRunning,
                    modifier = Modifier
                        .size(36.dp)
                        .clip(MarketRadius.Sm)
                        .background(TerminalCard)
                        .testTag("pipeline_quick_sync_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Sync,
                        contentDescription = "Run pipeline sync now",
                        tint = CyanRS,
                        modifier = Modifier.size(17.dp)
                    )
                }
                IconButton(
                    onClick = onOpenMonitor,
                    modifier = Modifier
                        .size(36.dp)
                        .clip(MarketRadius.Sm)
                        .background(TerminalCard)
                        .testTag("pipeline_open_monitor_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.MonitorHeart,
                        contentDescription = "Open pipeline monitor and audit logs",
                        tint = healthColor,
                        modifier = Modifier.size(17.dp)
                    )
                }
            }
        }
    }
}

/**
 * Full Pipeline Architecture, Cron Schedule, Validation Report, Fallback & Audit Log Monitor Dialog.
 */
@Composable
fun PipelineMonitorDialog(
    status: PipelineStatusState,
    cachedSnapshot: CachedSnapshotEntity?,
    auditLogs: List<PipelineAuditLogEntity>,
    onSelectSchedule: (CronSchedule) -> Unit,
    onToggleCron: (Boolean) -> Unit,
    onToggleAutoAi: (Boolean) -> Unit,
    onRunNow: () -> Unit,
    onSimulateFailover: () -> Unit,
    onClearLogs: () -> Unit,
    onDismiss: () -> Unit
) {
    val logFormatter = remember { SimpleDateFormat("dd MMM HH:mm:ss", Locale.ENGLISH) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth(0.94f)
                .fillMaxHeight(0.88f)
                .clip(MarketRadius.Lg)
                .border(1.dp, CyanRS.copy(alpha = 0.45f), MarketRadius.Lg),
            color = TerminalBackground
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                // Dialog Top Bar
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(TerminalSurface)
                        .border(1.dp, TerminalBorder)
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "AUTOMATED DATA PIPELINE & AUDIT MONITOR",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Black,
                            letterSpacing = 0.6.sp,
                            color = TextPrimary
                        )
                        Text(
                            text = "Cron Jobs • Validation Layer • Room Cache • Gemini AI",
                            fontSize = 10.sp,
                            color = CyanRS
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .size(40.dp)
                            .testTag("pipeline_monitor_close_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close monitor",
                            tint = TextSecondary
                        )
                    }
                }

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // 1. Live 6-Stage Pipeline Flow Indicator
                    item {
                        TerminalCardContainer {
                            TerminalSectionHeader(
                                title = "PIPELINE EXECUTION FLOW",
                                subtitle = "Current stage: ${status.currentStage.label}",
                                trailing = {
                                    StatusPill(
                                        label = if (status.isUsingCachedFallback) "FALLBACK" else "HEALTHY",
                                        accentColor = if (status.isUsingCachedFallback) AmberGold else BullishGreen
                                    )
                                }
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            val stages = listOf(
                                PipelineStage.FETCHING to "Sources",
                                PipelineStage.VALIDATING to "Validate",
                                PipelineStage.PERSISTING to "Room DB",
                                PipelineStage.AI_GENERATING to "Gemini AI",
                                PipelineStage.PUBLISHED to "Frontend"
                            )
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalScroll(rememberScrollState()),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                stages.forEachIndexed { idx, (stage, label) ->
                                    val isCurrent = status.currentStage == stage
                                    val isDone = status.currentStage == PipelineStage.PUBLISHED
                                    val accent = when {
                                        isCurrent -> CyanRS
                                        isDone -> BullishGreen
                                        else -> TextTertiary
                                    }
                                    Box(
                                        modifier = Modifier
                                            .clip(MarketRadius.Sm)
                                            .background(accent.copy(alpha = 0.14f))
                                            .border(1.dp, accent.copy(alpha = 0.45f), MarketRadius.Sm)
                                            .padding(horizontal = 8.dp, vertical = 5.dp)
                                    ) {
                                        Text(
                                            text = label,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = accent
                                        )
                                    }
                                    if (idx < stages.lastIndex) {
                                        Icon(
                                            imageVector = Icons.Default.ChevronRight,
                                            contentDescription = null,
                                            tint = TextTertiary,
                                            modifier = Modifier.size(14.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // 2. Cron Schedule & Controls
                    item {
                        TerminalCardContainer {
                            TerminalSectionHeader(
                                title = "CRON SCHEDULE & AUTOMATION",
                                subtitle = "Next scheduled run: ${logFormatter.format(Date(status.nextRunTimestampMs))}"
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                CronSchedule.values().forEach { sched ->
                                    val selected = status.schedule == sched
                                    Box(
                                        modifier = Modifier
                                            .weight(1f)
                                            .defaultMinSize(minHeight = 40.dp)
                                            .clip(MarketRadius.Sm)
                                            .background(if (selected) CyanRSDark else TerminalCard)
                                            .border(
                                                1.dp,
                                                if (selected) CyanRS else TerminalBorder,
                                                MarketRadius.Sm
                                            )
                                            .clickable { onSelectSchedule(sched) }
                                            .padding(vertical = 8.dp)
                                            .testTag("cron_schedule_${sched.name}"),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = sched.shortLabel,
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = if (selected) CyanRS else TextSecondary
                                        )
                                    }
                                }
                            }

                            Spacer(modifier = Modifier.height(10.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Scheduled Cron Updates", fontSize = 12.sp, color = TextPrimary)
                                Switch(
                                    checked = status.isCronEnabled,
                                    onCheckedChange = onToggleCron,
                                    modifier = Modifier.testTag("cron_enabled_switch")
                                )
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Automatic Gemini AI Summary", fontSize = 12.sp, color = TextPrimary)
                                Switch(
                                    checked = status.autoAiSummaryEnabled,
                                    onCheckedChange = onToggleAutoAi,
                                    modifier = Modifier.testTag("auto_ai_summary_switch")
                                )
                            }

                            Spacer(modifier = Modifier.height(10.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Button(
                                    onClick = onRunNow,
                                    enabled = !status.isRunning,
                                    colors = ButtonDefaults.buttonColors(containerColor = CyanRS),
                                    modifier = Modifier
                                        .weight(1f)
                                        .defaultMinSize(minHeight = 48.dp)
                                        .testTag("pipeline_run_now_button")
                                ) {
                                    Icon(Icons.Default.PlayArrow, contentDescription = null, tint = TerminalSurface, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Run Sync Now", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = TerminalSurface)
                                }

                                OutlinedButton(
                                    onClick = onSimulateFailover,
                                    enabled = !status.isRunning,
                                    border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.6f)),
                                    modifier = Modifier
                                        .weight(1f)
                                        .defaultMinSize(minHeight = 48.dp)
                                        .testTag("pipeline_test_fallback_button")
                                ) {
                                    Icon(Icons.Default.Shield, contentDescription = null, tint = AmberGold, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Test Fallback", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = AmberGold)
                                }
                            }
                        }
                    }

                    // 3. Data Quality Validation Layer Results
                    status.lastValidationReport?.let { report ->
                        item {
                            TerminalCardContainer {
                                TerminalSectionHeader(
                                    title = "DATA QUALITY VALIDATION LAYER",
                                    subtitle = report.scoreLabel,
                                    trailing = {
                                        StatusPill(
                                            label = if (report.isHealthy) "ALL PASS" else "WARNINGS",
                                            accentColor = if (report.isHealthy) BullishGreen else AmberGold
                                        )
                                    }
                                )
                                Spacer(modifier = Modifier.height(10.dp))
                                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    report.checks.forEach { check ->
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(MarketRadius.Sm)
                                                .background(TerminalCard)
                                                .padding(horizontal = 10.dp, vertical = 8.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Icon(
                                                imageVector = if (check.passed) Icons.Default.CheckCircle else Icons.Default.Warning,
                                                contentDescription = null,
                                                tint = if (check.passed) BullishGreen else AmberGold,
                                                modifier = Modifier.size(16.dp)
                                            )
                                            Spacer(modifier = Modifier.width(8.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = check.title,
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    color = TextPrimary
                                                )
                                                Text(
                                                    text = check.detail,
                                                    fontSize = 10.sp,
                                                    color = TextSecondary
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // 4. Cached Fallback Snapshot Status
                    if (cachedSnapshot != null) {
                        item {
                            TerminalCardContainer(
                                borderColor = if (status.isUsingCachedFallback) AmberGold else TerminalBorder
                            ) {
                                TerminalSectionHeader(
                                    title = "CACHED FALLBACK SNAPSHOT (ROOM DB)",
                                    subtitle = cachedSnapshot.asOfLabel
                                )
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = "Nifty 50: ${String.format("%,.2f", cachedSnapshot.nifty50Level)} • Nifty 500: ${String.format("%,.2f", cachedSnapshot.nifty500Level)} • ${cachedSnapshot.stockCount} Stocks • ${cachedSnapshot.validationScore}",
                                    fontSize = 11.sp,
                                    fontFamily = FontFamily.Monospace,
                                    color = TextPrimary
                                )
                            }
                        }
                    }

                    // 5. Audit Logs Header
                    item {
                        TerminalSectionHeader(
                            title = "PIPELINE AUDIT LOGS (${auditLogs.size})",
                            subtitle = "Persisted execution history, latency, and failover events",
                            trailing = {
                                if (auditLogs.isNotEmpty()) {
                                    TextButton(
                                        onClick = onClearLogs,
                                        modifier = Modifier.testTag("pipeline_clear_logs_button")
                                    ) {
                                        Text("Clear", fontSize = 11.sp, color = TextSecondary)
                                    }
                                }
                            }
                        )
                    }

                    if (auditLogs.isEmpty()) {
                        item {
                            Text(
                                text = "No audit logs recorded yet. Run a sync cycle to inspect telemetry.",
                                fontSize = 11.sp,
                                color = TextSecondary
                            )
                        }
                    } else {
                        items(auditLogs, key = { it.id }) { log ->
                            val accent = when (log.status) {
                                "SUCCESS" -> BullishGreen
                                "FALLBACK" -> AmberGold
                                else -> BearishRed
                            }
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(MarketRadius.Md)
                                    .background(TerminalSurface)
                                    .border(1.dp, TerminalBorder, MarketRadius.Md)
                                    .padding(10.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        StatusPill(label = log.status, accentColor = accent, showDot = false)
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = "${log.triggerType} (${log.scheduleLabel}) • ${log.durationMs}ms",
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = FontFamily.Monospace,
                                            color = TextPrimary
                                        )
                                    }
                                    Text(
                                        text = logFormatter.format(Date(log.timestampMs)),
                                        fontSize = 9.sp,
                                        fontFamily = FontFamily.Monospace,
                                        color = TextTertiary
                                    )
                                }
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = log.message,
                                    fontSize = 11.sp,
                                    lineHeight = 16.sp,
                                    color = TextSecondary
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
