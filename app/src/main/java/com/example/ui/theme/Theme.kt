package com.example.ui.theme

import android.app.Activity
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

private val LightColorScheme = lightColorScheme(
    primary = LightBullishGreen,
    onPrimary = LightSurface,
    primaryContainer = LightBullishGreenDark,
    onPrimaryContainer = LightBullishGreen,
    secondary = LightCyanRS,
    onSecondary = LightSurface,
    secondaryContainer = LightCyanRSDark,
    onSecondaryContainer = LightCyanRS,
    tertiary = LightAmberGold,
    onTertiary = LightSurface,
    tertiaryContainer = LightAmberDark,
    onTertiaryContainer = LightAmberWarning,
    error = LightBearishRed,
    onError = LightSurface,
    errorContainer = LightBearishRedDark,
    onErrorContainer = LightBearishRed,
    background = LightBackground,
    onBackground = LightTextPrimary,
    surface = LightSurface,
    onSurface = LightTextPrimary,
    surfaceVariant = LightCard,
    onSurfaceVariant = LightTextSecondary,
    outline = LightBorder
)

private val DarkColorScheme = darkColorScheme(
    primary = DarkBullishGreen,
    onPrimary = DarkBackground,
    primaryContainer = DarkBullishGreenDark,
    onPrimaryContainer = DarkBullishGreenGlow,
    secondary = DarkCyanRS,
    onSecondary = DarkBackground,
    secondaryContainer = DarkCyanRSDark,
    onSecondaryContainer = DarkCyanRS,
    tertiary = DarkAmberGold,
    onTertiary = DarkBackground,
    tertiaryContainer = DarkAmberWarning,
    onTertiaryContainer = DarkAmberGold,
    error = DarkBearishRed,
    onError = DarkTextPrimary,
    errorContainer = DarkBearishRedDark,
    onErrorContainer = DarkBearishRedGlow,
    background = DarkBackground,
    onBackground = DarkTextPrimary,
    surface = DarkSurface,
    onSurface = DarkTextPrimary,
    surfaceVariant = DarkCard,
    onSurfaceVariant = DarkTextSecondary,
    outline = DarkBorder
)

@Composable
fun MarketEdgeTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit
) {
    val terminalColors = if (darkTheme) DarkTerminalColors else LightTerminalColors
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme

    updateGlobalColors(terminalColors)

    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                val controller = WindowCompat.getInsetsController(window, view)
                controller.isAppearanceLightStatusBars = !darkTheme
                controller.isAppearanceLightNavigationBars = !darkTheme
            }
        }
    }

    CompositionLocalProvider(LocalTerminalColors provides terminalColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = Typography,
            content = content
        )
    }
}
