package com.naam.stockresearch.features.charts

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

@Composable
fun InteractiveChartScreen(prices: List<Float> = listOf(100f, 102f, 101f, 105f, 108f, 107f, 112f)) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Interactive OHLC Chart", style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(12.dp))
        Canvas(modifier = Modifier.fillMaxWidth().height(200.dp)) {
            val min = prices.minOrNull() ?: 0f
            val max = prices.maxOrNull() ?: 1f
            val span = (max - min).coerceAtLeast(1f)
            val stepX = size.width / (prices.size - 1).coerceAtLeast(1)
            for (i in 1 until prices.size) {
                val x1 = (i - 1) * stepX
                val y1 = size.height - ((prices[i - 1] - min) / span) * size.height
                val x2 = i * stepX
                val y2 = size.height - ((prices[i] - min) / span) * size.height
                drawLine(Color(0xFF38BDF8), Offset(x1, y1), Offset(x2, y2), strokeWidth = 5f)
            }
        }
    }
}
