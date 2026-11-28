package com.naam.stockresearch.features.market

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun MarketOverviewScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Indian Market Overview", style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(8.dp))
        Text("NSE · BSE · MCX Indices, Breadth & Sector Momentum", style = MaterialTheme.typography.bodyMedium)
    }
}
