package com.naam.stockresearch.features.portfolio

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun PortfolioScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Portfolio Analytics", style = MaterialTheme.typography.titleLarge)
        Text("Read-only holdings, sector exposure & diversification score", style = MaterialTheme.typography.bodyMedium)
    }
}
