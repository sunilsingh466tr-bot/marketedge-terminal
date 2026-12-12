package com.example.marketedge.ui.screens

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.example.ui.theme.*
import java.io.ByteArrayInputStream

private const val LOCAL_WEB_HOST = "marketedge.local"
private const val LOCAL_WEB_ORIGIN = "https://$LOCAL_WEB_HOST/"

/**
 * WebTerminalScreen embeds the unified MarketEdge Web Application
 * inside the Android app using a local-asset virtual origin so local JSON data fetches
 * work seamlessly offline with zero file:// CORS errors.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WebTerminalScreen(
    modifier: Modifier = Modifier
) {
    var webViewInstance by remember { mutableStateOf<WebView?>(null) }
    var isLoading by remember { mutableStateOf(true) }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(TerminalBackground)
    ) {
        Surface(
            color = TerminalSurface,
            border = BorderStroke(1.dp, TerminalBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "WEB TERMINAL",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Black,
                        color = CyanRS
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "• Unified MarketEdge Web Desk",
                        fontSize = 11.sp,
                        color = TextSecondary
                    )
                }

                IconButton(
                    onClick = { webViewInstance?.reload() },
                    modifier = Modifier
                        .size(32.dp)
                        .testTag("web_terminal_refresh")
                ) {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Reload Web Terminal",
                        tint = TextSecondary,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }

        Box(modifier = Modifier.fillMaxSize()) {
            AndroidView(
                factory = { context ->
                    WebView(context).apply {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                        settings.apply {
                            javaScriptEnabled = true
                            domStorageEnabled = true
                            databaseEnabled = true
                            useWideViewPort = true
                            loadWithOverviewMode = true
                            cacheMode = WebSettings.LOAD_DEFAULT
                        }
                        webViewClient = object : WebViewClient() {
                            override fun shouldInterceptRequest(
                                view: WebView?,
                                request: WebResourceRequest?
                            ): WebResourceResponse? {
                                val uri = request?.url ?: return null
                                if (uri.host == LOCAL_WEB_HOST) {
                                    val rawPath = uri.path?.trimStart('/')?.ifBlank { "index.html" } ?: "index.html"
                                    val assetPath = "web/$rawPath"
                                    return try {
                                        val stream = context.assets.open(assetPath)
                                        val mime = when {
                                            rawPath.endsWith(".html") -> "text/html"
                                            rawPath.endsWith(".css") -> "text/css"
                                            rawPath.endsWith(".js") -> "application/javascript"
                                            rawPath.endsWith(".json") -> "application/json"
                                            rawPath.endsWith(".svg") -> "image/svg+xml"
                                            else -> "application/octet-stream"
                                        }
                                        WebResourceResponse(mime, "UTF-8", stream)
                                    } catch (_: Exception) {
                                        WebResourceResponse(
                                            "application/json",
                                            "UTF-8",
                                            404,
                                            "Not Found",
                                            emptyMap(),
                                            ByteArrayInputStream("{}".toByteArray())
                                        )
                                    }
                                }
                                return super.shouldInterceptRequest(view, request)
                            }

                            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                                isLoading = true
                            }

                            override fun onPageFinished(view: WebView?, url: String?) {
                                isLoading = false
                            }
                        }
                        webChromeClient = WebChromeClient()
                        loadUrl("${LOCAL_WEB_ORIGIN}index.html")
                        webViewInstance = this
                    }
                },
                modifier = Modifier
                    .fillMaxSize()
                    .testTag("web_terminal_view")
            )

            if (isLoading) {
                CircularProgressIndicator(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .size(36.dp),
                    color = CyanRS,
                    strokeWidth = 3.dp
                )
            }
        }
    }
}
