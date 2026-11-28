package com.naam.stockresearch.features.risk

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun RiskScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Risk Management", style = MaterialTheme.typography.titleLarge)
        Text("Independent position sizing, R:R & liquidity checks", style = MaterialTheme.typography.bodyMedium)
    }
}
