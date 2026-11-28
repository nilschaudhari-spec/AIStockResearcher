package com.naam.stockresearch.features.papertrading

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun PaperTradingScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Paper Trading (Virtual Capital)", style = MaterialTheme.typography.titleLarge)
        Text("Simulated NSE/BSE/MCX execution isolated from live brokerage", style = MaterialTheme.typography.bodyMedium)
    }
}
