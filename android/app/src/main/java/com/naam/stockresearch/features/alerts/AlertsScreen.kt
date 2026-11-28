package com.naam.stockresearch.features.alerts

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun AlertsScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Alerts & Notifications", style = MaterialTheme.typography.titleLarge)
        Text("Price, RSI, Pattern, Breakout & Risk Cooldown Alerts", style = MaterialTheme.typography.bodyMedium)
    }
}
