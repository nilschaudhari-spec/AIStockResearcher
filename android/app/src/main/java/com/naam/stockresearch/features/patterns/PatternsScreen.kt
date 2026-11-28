package com.naam.stockresearch.features.patterns

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun PatternsScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Candlestick & Chart Patterns", style = MaterialTheme.typography.titleLarge)
        Text("Hammer, Engulfing, Morning Star, Double Bottom & Breakouts", style = MaterialTheme.typography.bodyMedium)
    }
}
