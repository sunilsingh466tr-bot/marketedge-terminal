package com.example.marketedge.ai

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.marketedge.data.MarketPulseData
import com.example.marketedge.data.local.ThesisNoteEntity
import com.example.marketedge.model.EarningsResult
import com.example.marketedge.model.ScreenerStock
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

private const val TAG = "GeminiResearchVM"

sealed interface AiUiState {
    data object Idle : AiUiState
    data object Loading : AiUiState
    data class Streaming(val text: String) : AiUiState
    data class Success(val text: String) : AiUiState
    data class Error(val message: String) : AiUiState
}

data class AiChatMessage(
    val id: String = UUID.randomUUID().toString(),
    val isUser: Boolean,
    val text: String,
    val isStreaming: Boolean = false,
    val isError: Boolean = false,
    val contextSymbol: String? = null
)

class GeminiResearchViewModel(
    private val repository: GeminiResearchRepository = GeminiResearchRepository()
) : ViewModel() {

    private val _chatMessages = MutableStateFlow<List<AiChatMessage>>(emptyList())
    val chatMessages: StateFlow<List<AiChatMessage>> = _chatMessages.asStateFlow()

    private val _chatUiState = MutableStateFlow<AiUiState>(AiUiState.Idle)
    val chatUiState: StateFlow<AiUiState> = _chatUiState.asStateFlow()

    private val _focusedStock = MutableStateFlow<ScreenerStock?>(null)
    val focusedStock: StateFlow<ScreenerStock?> = _focusedStock.asStateFlow()

    private val _stockBriefStates = MutableStateFlow<Map<String, AiUiState>>(emptyMap())
    val stockBriefStates: StateFlow<Map<String, AiUiState>> = _stockBriefStates.asStateFlow()

    private var activeChatJob: Job? = null
    private val activeBriefJobs = mutableMapOf<String, Job>()

    fun focusOnStock(stock: ScreenerStock?) {
        _focusedStock.value = stock
    }

    fun clearChat() {
        activeChatJob?.cancel()
        activeChatJob = null
        _chatMessages.value = emptyList()
        _chatUiState.value = AiUiState.Idle
    }

    fun cancelActiveChat() {
        activeChatJob?.cancel()
        activeChatJob = null
        _chatMessages.update { list ->
            list.map { msg ->
                if (msg.isStreaming) {
                    if (msg.text.isBlank()) msg.copy(text = "Generation stopped.", isStreaming = false)
                    else msg.copy(isStreaming = false)
                } else msg
            }
        }
        _chatUiState.value = AiUiState.Idle
    }

    fun sendChatPrompt(
        userPrompt: String,
        pulse: MarketPulseData,
        allStocks: List<ScreenerStock>,
        earnings: List<EarningsResult>,
        savedThesisForFocusedStock: ThesisNoteEntity? = null
    ) {
        val trimmed = userPrompt.trim()
        if (trimmed.isEmpty()) return

        activeChatJob?.cancel()

        val focus = _focusedStock.value
        val userMessage = AiChatMessage(
            isUser = true,
            text = trimmed,
            contextSymbol = focus?.symbol
        )
        val assistantPlaceholderId = UUID.randomUUID().toString()
        val assistantPlaceholder = AiChatMessage(
            id = assistantPlaceholderId,
            isUser = false,
            text = "",
            isStreaming = true,
            contextSymbol = focus?.symbol
        )

        val priorHistory = _chatMessages.value
            .filter { !it.isError && it.text.isNotBlank() }
            .takeLast(6)

        _chatMessages.update { it + userMessage + assistantPlaceholder }
        _chatUiState.value = AiUiState.Loading

        val fullPrompt = buildChatPrompt(
            userPrompt = trimmed,
            priorHistory = priorHistory,
            pulse = pulse,
            allStocks = allStocks,
            earnings = earnings,
            focusedStock = focus,
            savedThesis = savedThesisForFocusedStock
        )

        activeChatJob = viewModelScope.launch {
            try {
                val finalText = repository.streamResponse(
                    prompt = fullPrompt,
                    onAttemptStart = {
                        _chatUiState.value = AiUiState.Loading
                        updateAssistantMessage(assistantPlaceholderId, text = "", isStreaming = true, isError = false)
                    },
                    onDelta = { accumulated ->
                        _chatUiState.value = AiUiState.Streaming(accumulated)
                        updateAssistantMessage(assistantPlaceholderId, text = accumulated, isStreaming = true, isError = false)
                    }
                )

                if (finalText.isNotBlank()) {
                    updateAssistantMessage(assistantPlaceholderId, text = finalText, isStreaming = false, isError = false)
                    _chatUiState.value = AiUiState.Success(finalText)
                } else {
                    val emptyMsg = "Gemini returned an empty response. Please try rephrasing your question."
                    updateAssistantMessage(assistantPlaceholderId, text = emptyMsg, isStreaming = false, isError = true)
                    _chatUiState.value = AiUiState.Error(emptyMsg)
                }
            } catch (e: TimeoutCancellationException) {
                Log.e(TAG, "Chat streaming timed out after fallback attempt", e)
                val timeoutMsg = "Request timed out. Please check your connection and try again."
                updateAssistantMessage(assistantPlaceholderId, text = timeoutMsg, isStreaming = false, isError = true)
                _chatUiState.value = AiUiState.Error(timeoutMsg)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                val errorMsg = repository.describeError(e, "Failed to generate AI research response.")
                Log.e(TAG, "Gemini chat generation failed: $errorMsg", e)
                updateAssistantMessage(assistantPlaceholderId, text = errorMsg, isStreaming = false, isError = true)
                _chatUiState.value = AiUiState.Error(errorMsg)
            }
        }
    }

    fun generateStockBrief(
        stock: ScreenerStock,
        savedThesis: ThesisNoteEntity?
    ) {
        val symbol = stock.symbol
        activeBriefJobs[symbol]?.cancel()

        val stockContext = repository.buildStockContext(stock, savedThesis)
        val prompt = """
$stockContext

Prepare a concise MarketEdge AI Research Brief for ${stock.symbol} (${stock.name}) with 4 short sections:
1. Trend & Momentum Setup (price vs 21/50/200 MAs, RS Rank ${stock.rsScore}, volume & patterns)
2. Fundamental & Guidance Drivers (latest quarter takeaways, guidance, capex pipeline)
3. Quantitative Risk Profile (volatility, beta, drawdown, 1-sigma range)
4. Key Watchpoints & Invalidation Risks (2-3 actionable things an analyst should monitor next)
Keep the entire brief under 220 words.
        """.trimIndent()

        setStockBriefState(symbol, AiUiState.Loading)

        activeBriefJobs[symbol] = viewModelScope.launch {
            try {
                val result = repository.streamResponse(
                    prompt = prompt,
                    onAttemptStart = {
                        setStockBriefState(symbol, AiUiState.Loading)
                    },
                    onDelta = { accumulated ->
                        setStockBriefState(symbol, AiUiState.Streaming(accumulated))
                    }
                )
                if (result.isNotBlank()) {
                    setStockBriefState(symbol, AiUiState.Success(result))
                } else {
                    setStockBriefState(symbol, AiUiState.Error("Gemini returned an empty research brief."))
                }
            } catch (e: TimeoutCancellationException) {
                Log.e(TAG, "Stock brief timed out for $symbol after fallback attempt", e)
                setStockBriefState(symbol, AiUiState.Error("Generation timed out. Tap Retry to try again."))
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                val errorMsg = repository.describeError(e, "AI brief generation failed.")
                Log.e(TAG, "Stock brief failed for $symbol: $errorMsg", e)
                setStockBriefState(symbol, AiUiState.Error(errorMsg))
            }
        }
    }

    private fun setStockBriefState(symbol: String, state: AiUiState) {
        _stockBriefStates.update { current ->
            current + (symbol to state)
        }
    }

    private fun updateAssistantMessage(
        id: String,
        text: String,
        isStreaming: Boolean,
        isError: Boolean
    ) {
        _chatMessages.update { list ->
            list.map { msg ->
                if (msg.id == id) msg.copy(text = text, isStreaming = isStreaming, isError = isError)
                else msg
            }
        }
    }

    private fun buildChatPrompt(
        userPrompt: String,
        priorHistory: List<AiChatMessage>,
        pulse: MarketPulseData,
        allStocks: List<ScreenerStock>,
        earnings: List<EarningsResult>,
        focusedStock: ScreenerStock?,
        savedThesis: ThesisNoteEntity?
    ): String {
        val sb = StringBuilder()
        sb.appendLine(repository.buildMarketContext(pulse, allStocks, earnings))
        if (focusedStock != null) {
            sb.appendLine()
            sb.appendLine(repository.buildStockContext(focusedStock, savedThesis))
        }
        if (priorHistory.isNotEmpty()) {
            sb.appendLine()
            sb.appendLine("[RECENT CONVERSATION]")
            priorHistory.forEach { msg ->
                val role = if (msg.isUser) "User" else "MarketEdge AI"
                sb.appendLine("$role: ${msg.text}")
            }
        }
        sb.appendLine()
        sb.appendLine("[CURRENT QUESTION]")
        sb.append(userPrompt)
        return sb.toString()
    }
}
