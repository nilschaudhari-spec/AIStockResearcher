package com.naam.stockresearch.features.charts

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.naam.stockresearch.core.security.SecurityGuard
import com.naam.stockresearch.core.ui.InstrumentAutocompleteField
import com.naam.stockresearch.data.model.CandleDto
import com.naam.stockresearch.domain.repository.MarketRepository
import com.naam.stockresearch.utils.Formatters
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject
import kotlin.math.roundToInt

@HiltViewModel
class InteractiveChartViewModel @Inject constructor(
    private val repository: MarketRepository
) : ViewModel() {
    private val _candles = MutableStateFlow<List<CandleDto>>(emptyList())
    val candles = _candles.asStateFlow()

    fun load(rawSymbol: String, timeframe: String) {
        val sym = SecurityGuard.sanitizeSymbol(rawSymbol)
        viewModelScope.launch {
            repository.loadCandles(sym, timeframe).onSuccess { _candles.value = it }
        }
    }
}

@Composable
fun InteractiveChartScreen(viewModel: InteractiveChartViewModel = hiltViewModel()) {
    val candles by viewModel.candles.collectAsState()
    var symbol by remember { mutableStateOf("NSE:RELIANCE") }
    var timeframe by remember { mutableStateOf("1D") }
    var selectedIdx by remember { mutableStateOf<Int?>(null) }

    LaunchedEffect(Unit) { viewModel.load(symbol, timeframe) }
    LaunchedEffect(candles) { selectedIdx = null }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Interactive OHLC Chart", style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            InstrumentAutocompleteField(
                value = symbol,
                onValueChange = { symbol = it },
                onSelect = { viewModel.load(it.canonicalSymbol, timeframe) },
                label = "Symbol",
                modifier = Modifier.weight(1f)
            )
            Button(onClick = { viewModel.load(symbol, timeframe) }) { Text("Load") }
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("15m", "1h", "1D", "1W").forEach { tf ->
                OutlinedButton(onClick = { timeframe = tf; viewModel.load(symbol, tf) }) { Text(tf) }
            }
        }
        Spacer(Modifier.height(12.dp))

        val activeCandle = selectedIdx?.let { candles.getOrNull(it) } ?: candles.lastOrNull()
        activeCandle?.let { c ->
            Surface(
                tonalElevation = 2.dp,
                shape = MaterialTheme.shapes.medium,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(10.dp)) {
                    Text(
                        text = "${if (selectedIdx != null) "Selected" else "Latest"}: ${c.timestamp.take(10)}  ·  Close: ${Formatters.formatInr(c.close)}",
                        style = MaterialTheme.typography.labelLarge
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = "O: ${Formatters.formatInr(c.open)}  H: ${Formatters.formatInr(c.high)}  L: ${Formatters.formatInr(c.low)}  Vol: ${c.volume.toLong()}",
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
            Spacer(Modifier.height(8.dp))
        }

        val prices = candles.map { it.close.toFloat() }
        if (prices.size >= 2) {
            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(220.dp)
                    .pointerInput(prices) {
                        detectTapGestures { offset ->
                            val ratio = (offset.x / size.width.coerceAtLeast(1)).coerceIn(0f, 1f)
                            selectedIdx = (ratio * (prices.size - 1)).roundToInt()
                        }
                    }
                    .pointerInput(prices) {
                        detectHorizontalDragGestures(
                            onDragEnd = { selectedIdx = null },
                            onDragCancel = { selectedIdx = null }
                        ) { change, _ ->
                            val ratio = (change.position.x / size.width.coerceAtLeast(1)).coerceIn(0f, 1f)
                            selectedIdx = (ratio * (prices.size - 1)).roundToInt()
                        }
                    }
            ) {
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
                selectedIdx?.let { idx ->
                    val cx = idx * stepX
                    val cy = size.height - ((prices[idx] - min) / span) * size.height
                    drawLine(
                        color = Color(0xFF94A3B8),
                        start = Offset(cx, 0f),
                        end = Offset(cx, size.height),
                        strokeWidth = 2f,
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 10f), 0f)
                    )
                    drawCircle(Color(0xFF38BDF8), radius = 10f, center = Offset(cx, cy))
                }
            }
            Text(
                "Tap or drag along the graph to inspect the exact price on any date.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.secondary
            )
        } else {
            Text("No candle bars loaded for $symbol ($timeframe).", style = MaterialTheme.typography.bodySmall)
        }
    }
}
