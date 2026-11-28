package com.naam.stockresearch.features.research

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun StockResearchScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Stock Research & Evidence", style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(8.dp))
        Text("Technicals, Patterns, Fundamentals, News, Risk & Scenarios", style = MaterialTheme.typography.bodyMedium)
    }
}
