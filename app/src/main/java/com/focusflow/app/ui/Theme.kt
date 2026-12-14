package com.focusflow.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val TAGS = listOf(
    "General" to Color(0xFF6B7280), "Math" to Color(0xFF4F46E5),
    "Physics" to Color(0xFF0891B2), "Coding" to Color(0xFF059669)
)
fun tagColor(n: String) = TAGS.firstOrNull { it.first == n }?.second ?: Color(0xFF6B7280)
fun priorityColor(p: String) = when (p) { "high" -> Color(0xFFD92D34); "low" -> Color(0xFF3B6FD4); else -> Color(0xFFC97A00) }

@Composable
fun FocusFlowTheme(content: @Composable () -> Unit) {
    val scheme = if (isSystemInDarkTheme())
        darkColorScheme(primary = Color(0xFF8B86FF), onPrimary = Color(0xFF14142B),
            background = Color(0xFF121317), surface = Color(0xFF1B1D23), surfaceVariant = Color(0xFF25264A))
    else
        lightColorScheme(primary = Color(0xFF4F46E5), background = Color(0xFFF6F5F2),
            surface = Color.White, surfaceVariant = Color(0xFFECEEFF))
    MaterialTheme(colorScheme = scheme, content = content)
}
