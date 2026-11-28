package com.naam.stockresearch.features.backtesting

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun BacktestingSummaryScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Backtesting Summaries", style = MaterialTheme.typography.titleLarge)
        Text("CAGR, Sharpe, Sortino, Drawdown & Walk-Forward Results", style = MaterialTheme.typography.bodyMedium)
    }
}
