package com.naam.stockresearch.features.derivatives

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun DerivativesScreen() {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Derivatives & Option Chain", style = MaterialTheme.typography.titleLarge)
        Text("PCR, Max Pain, Futures Basis & Black-Scholes Greeks", style = MaterialTheme.typography.bodyMedium)
    }
}
