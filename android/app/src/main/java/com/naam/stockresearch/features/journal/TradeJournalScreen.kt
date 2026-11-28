package com.naam.stockresearch.features.journal

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun TradeJournalScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Trade Journal", style = MaterialTheme.typography.titleLarge)
        Text("Setup performance & behavioral discipline tracking", style = MaterialTheme.typography.bodyMedium)
    }
}
