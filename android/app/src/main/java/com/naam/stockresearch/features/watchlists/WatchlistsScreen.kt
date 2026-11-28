package com.naam.stockresearch.features.watchlists

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun WatchlistsScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Watchlists", style = MaterialTheme.typography.titleLarge)
        Text("Custom NSE, BSE, and MCX instrument watchlists", style = MaterialTheme.typography.bodyMedium)
    }
}
