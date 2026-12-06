package com.github.f462.klockin.wear

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

/**
 * Material 3 color scheme seeded with the app's emerald brand color
 * (`#059669`, the same seed the React Native theme and boot splash use),
 * with a dark variant for night-time watch use.
 */
private val EmeraldLight = lightColorScheme(
  primary = Color(0xFF059669),
  onPrimary = Color(0xFFFFFFFF),
  primaryContainer = Color(0xFFD1FAE5),
  onPrimaryContainer = Color(0xFF064E3B),
  secondary = Color(0xFF41615A),
  onSecondary = Color(0xFFFFFFFF),
  secondaryContainer = Color(0xFFC4E8DE),
  onSecondaryContainer = Color(0xFF00201A),
  background = Color(0xFFF5FBF8),
  onBackground = Color(0xFF171D1B),
  surface = Color(0xFFF5FBF8),
  onSurface = Color(0xFF171D1B),
  surfaceVariant = Color(0xFFDBE6E2),
  onSurfaceVariant = Color(0xFF404946),
  outline = Color(0xFF707976),
  error = Color(0xFFBA1A1A),
  onError = Color(0xFFFFFFFF),
  errorContainer = Color(0xFFFFDAD6),
  onErrorContainer = Color(0xFF410002),
)

private val EmeraldDark = darkColorScheme(
  primary = Color(0xFF74D8B8),
  onPrimary = Color(0xFF04402E),
  primaryContainer = Color(0xFF0B5F49),
  onPrimaryContainer = Color(0xFFD1FAE5),
  secondary = Color(0xFFA9C5BD),
  onSecondary = Color(0xFF12352E),
  secondaryContainer = Color(0xFF294640),
  onSecondaryContainer = Color(0xFFC4E8DE),
  background = Color(0xFF0F1614),
  onBackground = Color(0xFFDEE5E2),
  surface = Color(0xFF0F1614),
  onSurface = Color(0xFFDEE5E2),
  surfaceVariant = Color(0xFF404946),
  onSurfaceVariant = Color(0xFFC0C9C5),
  outline = Color(0xFF8B9490),
  error = Color(0xFFFFB4AB),
  onError = Color(0xFF690005),
  errorContainer = Color(0xFF93000A),
  onErrorContainer = Color(0xFFFFDAD6),
)

@Composable
fun KlockinWearTheme(content: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = if (isSystemInDarkTheme()) EmeraldDark else EmeraldLight,
    content = content,
  )
}
