package com.naam.stockresearch.features.news

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun NewsScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("News Intelligence", style = MaterialTheme.typography.titleLarge)
        Text("NSE, BSE, MCX, RBI & SEBI Catalyst Feed", style = MaterialTheme.typography.bodyMedium)
    }
}
