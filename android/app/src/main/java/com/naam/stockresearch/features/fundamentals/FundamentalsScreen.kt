package com.naam.stockresearch.features.fundamentals

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun FundamentalsScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Fundamental Analysis", style = MaterialTheme.typography.titleLarge)
        Text("ROE, ROCE, Debt/Equity, Valuation & Peer Comparison", style = MaterialTheme.typography.bodyMedium)
    }
}
