package com.example.marketedge.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.marketedge.ai.AiChatMessage
import com.example.marketedge.ai.AiUiState
import com.example.marketedge.model.ScreenerStock
import com.example.ui.theme.*

@Composable
fun AiResearchScreen(
    messages: List<AiChatMessage>,
    uiState: AiUiState,
    focusedStock: ScreenerStock?,
    onClearFocusStock: () -> Unit,
    onSendPrompt: (String) -> Unit,
    onCancelGeneration: () -> Unit,
    onClearChat: () -> Unit,
    modifier: Modifier = Modifier
) {
    var inputText by remember { mutableStateOf("") }
    val listState = rememberLazyListState()
    val isBusy = uiState is AiUiState.Loading || uiState is AiUiState.Streaming

    LaunchedEffect(messages.size, messages.lastOrNull()?.text?.length) {
        if (messages.isNotEmpty()) {
            listState.animateScrollToItem(messages.lastIndex)
        }
    }

    val quickPrompts = remember(focusedStock?.symbol) {
        if (focusedStock != null) {
            listOf(
                "Analyze ${focusedStock.symbol}'s momentum setup & risk profile",
                "Summarize ${focusedStock.symbol}'s concall guidance & catalysts",
                "What are key downside risks for ${focusedStock.symbol}?",
                "Compare ${focusedStock.symbol} vs Nifty 500 trend"
            )
        } else {
            listOf(
                "Summarize today's Market Pulse & FII/DII flows",
                "Compare top RS momentum leaders in the screener",
                "Highlight key earnings beats & management triggers",
                "Explain RS Rank vs RSI & pocket pivot breakouts"
            )
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(TerminalBackground)
            .imePadding()
    ) {
        // AI Header Card
        AiResearchHeader(
            focusedStock = focusedStock,
            hasMessages = messages.isNotEmpty(),
            onClearFocusStock = onClearFocusStock,
            onClearChat = onClearChat
        )

        // Conversation / Empty State Area
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
        ) {
            if (messages.isEmpty()) {
                AiWelcomeEmptyState(
                    focusedStock = focusedStock,
                    quickPrompts = quickPrompts,
                    onPromptClick = { prompt -> onSendPrompt(prompt) }
                )
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxSize()
                        .testTag("ai_chat_message_list"),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(messages, key = { it.id }) { msg ->
                        AiChatBubble(
                            message = msg,
                            onRetry = if (msg.isError) {
                                {
                                    val lastUserPrompt = messages.lastOrNull { it.isUser }?.text
                                    if (!lastUserPrompt.isNullOrBlank()) {
                                        onSendPrompt(lastUserPrompt)
                                    }
                                }
                            } else null
                        )
                    }
                }
            }
        }

        // Quick-prompt chips row when chat has started
        if (messages.isNotEmpty() && !isBusy) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                quickPrompts.forEachIndexed { idx, prompt ->
                    Surface(
                        color = TerminalCard,
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, TerminalBorder),
                        modifier = Modifier
                            .clickable { onSendPrompt(prompt) }
                            .testTag("ai_followup_chip_$idx")
                    ) {
                        Text(
                            text = prompt,
                            fontSize = 11.sp,
                            color = TextSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                        )
                    }
                }
            }
        }

        // Bottom Prompt Input Bar
        Surface(
            color = TerminalSurface,
            border = BorderStroke(1.dp, TerminalBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = inputText,
                    onValueChange = { inputText = it },
                    placeholder = {
                        Text(
                            text = if (focusedStock != null) {
                                stringResource(R.string.ai_input_placeholder_stock, focusedStock.symbol)
                            } else {
                                stringResource(R.string.ai_input_placeholder)
                            },
                            fontSize = 13.sp,
                            color = TextTertiary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    singleLine = false,
                    maxLines = 3,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                    keyboardActions = KeyboardActions(
                        onSend = {
                            if (inputText.isNotBlank() && !isBusy) {
                                val toSend = inputText
                                inputText = ""
                                onSendPrompt(toSend)
                            }
                        }
                    ),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = CyanRS,
                        unfocusedBorderColor = TerminalBorder,
                        focusedContainerColor = TerminalCard,
                        unfocusedContainerColor = TerminalCard,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary,
                        cursorColor = CyanRS
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("ai_prompt_input")
                )

                if (isBusy) {
                    IconButton(
                        onClick = onCancelGeneration,
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(BearishRed.copy(alpha = 0.16f))
                            .border(1.dp, BearishRed.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                            .testTag("ai_stop_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Stop,
                            contentDescription = stringResource(R.string.ai_stop_generation),
                            tint = BearishRed,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                } else {
                    IconButton(
                        onClick = {
                            if (inputText.isNotBlank()) {
                                val toSend = inputText
                                inputText = ""
                                onSendPrompt(toSend)
                            }
                        },
                        enabled = inputText.isNotBlank(),
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                if (inputText.isNotBlank()) CyanRS else TerminalCard
                            )
                            .testTag("ai_send_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Send,
                            contentDescription = stringResource(R.string.ai_send_prompt),
                            tint = if (inputText.isNotBlank()) TerminalSurface else TextTertiary,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun AiResearchHeader(
    focusedStock: ScreenerStock?,
    hasMessages: Boolean,
    onClearFocusStock: () -> Unit,
    onClearChat: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(
                Brush.horizontalGradient(
                    colors = listOf(
                        TerminalSurface,
                        CyanRS.copy(alpha = 0.08f)
                    )
                )
            )
            .border(1.dp, TerminalBorder)
            .padding(horizontal = 16.dp, vertical = 12.dp)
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
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(CyanRS.copy(alpha = 0.16f))
                        .border(1.dp, CyanRS.copy(alpha = 0.4f), RoundedCornerShape(10.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.AutoAwesome,
                        contentDescription = stringResource(R.string.ai_research_title),
                        tint = CyanRS,
                        modifier = Modifier.size(18.dp)
                    )
                }
                Spacer(modifier = Modifier.width(10.dp))
                Column {
                    Text(
                        text = stringResource(R.string.ai_research_title),
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Text(
                        text = stringResource(R.string.ai_research_subtitle),
                        fontSize = 11.sp,
                        color = TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            if (hasMessages) {
                TextButton(
                    onClick = onClearChat,
                    modifier = Modifier
                        .defaultMinSize(minHeight = 48.dp)
                        .testTag("ai_clear_chat_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.DeleteOutline,
                        contentDescription = stringResource(R.string.ai_clear_chat),
                        tint = TextSecondary,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = stringResource(R.string.ai_clear_chat),
                        fontSize = 12.sp,
                        color = TextSecondary
                    )
                }
            }
        }

        if (focusedStock != null) {
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(CyanRS.copy(alpha = 0.12f))
                    .border(1.dp, CyanRS.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Default.TrackChanges,
                    contentDescription = null,
                    tint = CyanRS,
                    modifier = Modifier.size(14.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Context: ${focusedStock.symbol} • RS ${focusedStock.rsScore} • ₹${String.format("%,.2f", focusedStock.currentPrice)}",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = FontFamily.Monospace,
                    color = CyanRS,
                    modifier = Modifier.weight(1f, fill = false)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Icon(
                    imageVector = Icons.Default.Close,
                    contentDescription = stringResource(R.string.ai_clear_stock_context),
                    tint = CyanRS,
                    modifier = Modifier
                        .size(16.dp)
                        .clickable { onClearFocusStock() }
                        .testTag("ai_clear_stock_focus")
                )
            }
        }
    }
}

@Composable
private fun AiWelcomeEmptyState(
    focusedStock: ScreenerStock?,
    quickPrompts: List<String>,
    onPromptClick: (String) -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(TerminalSurface)
                    .border(1.dp, TerminalBorder, RoundedCornerShape(14.dp))
                    .padding(16.dp)
            ) {
                Text(
                    text = if (focusedStock != null) {
                        "Deep-dive research on ${focusedStock.symbol}"
                    } else {
                        stringResource(R.string.ai_welcome_heading)
                    },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = stringResource(R.string.ai_welcome_description),
                    fontSize = 13.sp,
                    lineHeight = 19.sp,
                    color = TextSecondary
                )
            }
        }

        item {
            Text(
                text = stringResource(R.string.ai_suggested_prompts),
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.6.sp,
                color = TextTertiary,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        items(quickPrompts.size) { index ->
            val prompt = quickPrompts[index]
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(TerminalSurface)
                    .border(1.dp, TerminalBorder, RoundedCornerShape(12.dp))
                    .clickable { onPromptClick(prompt) }
                    .padding(horizontal = 14.dp, vertical = 12.dp)
                    .testTag("ai_starter_prompt_$index"),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = prompt,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                    color = TextPrimary,
                    modifier = Modifier.weight(1f)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Icon(
                    imageVector = Icons.Default.ArrowOutward,
                    contentDescription = null,
                    tint = CyanRS,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
    }
}

@Composable
private fun AiChatBubble(
    message: AiChatMessage,
    onRetry: (() -> Unit)?
) {
    val alignment = if (message.isUser) Alignment.End else Alignment.Start
    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = alignment
    ) {
        if (!message.isUser) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(bottom = 4.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(18.dp)
                        .clip(CircleShape)
                        .background(if (message.isError) BearishRed.copy(alpha = 0.16f) else CyanRS.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (message.isError) Icons.Default.ErrorOutline else Icons.Default.AutoAwesome,
                        contentDescription = null,
                        tint = if (message.isError) BearishRed else CyanRS,
                        modifier = Modifier.size(11.dp)
                    )
                }
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (message.isError) "AI Research Error" else "MarketEdge AI",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (message.isError) BearishRed else CyanRS
                )
                if (message.contextSymbol != null) {
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "• ${message.contextSymbol}",
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        color = TextTertiary
                    )
                }
            }
        }

        Surface(
            color = when {
                message.isUser -> CyanRS.copy(alpha = 0.14f)
                message.isError -> BearishRed.copy(alpha = 0.10f)
                else -> TerminalSurface
            },
            shape = RoundedCornerShape(
                topStart = 12.dp,
                topEnd = 12.dp,
                bottomStart = if (message.isUser) 12.dp else 4.dp,
                bottomEnd = if (message.isUser) 4.dp else 12.dp
            ),
            border = BorderStroke(
                width = 1.dp,
                color = when {
                    message.isUser -> CyanRS.copy(alpha = 0.4f)
                    message.isError -> BearishRed.copy(alpha = 0.4f)
                    else -> TerminalBorder
                }
            ),
            modifier = Modifier.widthIn(max = 640.dp)
        ) {
            Column(modifier = Modifier.padding(12.dp)) {
                if (message.isStreaming && message.text.isBlank()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(14.dp),
                            strokeWidth = 2.dp,
                            color = CyanRS
                        )
                        Text(
                            text = stringResource(R.string.ai_analyzing_market),
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                    }
                } else {
                    Text(
                        text = message.text,
                        fontSize = 13.sp,
                        lineHeight = 20.sp,
                        color = if (message.isError) BearishRed else TextPrimary
                    )
                    if (message.isStreaming) {
                        Spacer(modifier = Modifier.height(6.dp))
                        LinearProgressIndicator(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(2.dp)
                                .clip(RoundedCornerShape(1.dp)),
                            color = CyanRS,
                            trackColor = TerminalCard
                        )
                    }
                }

                if (message.isError && onRetry != null) {
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = onRetry,
                        border = BorderStroke(1.dp, BearishRed.copy(alpha = 0.5f)),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                        modifier = Modifier
                            .defaultMinSize(minHeight = 48.dp)
                            .testTag("ai_retry_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = null,
                            tint = BearishRed,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = stringResource(R.string.ai_retry),
                            fontSize = 12.sp,
                            color = BearishRed
                        )
                    }
                }
            }
        }
    }
}
