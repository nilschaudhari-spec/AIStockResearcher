package com.naam.stockresearch.core.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.naam.stockresearch.data.api.StockResearchApi
import com.naam.stockresearch.data.model.InstrumentDto
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

private val FALLBACK_INSTRUMENTS = listOf(
    InstrumentDto("fb-1", "NSE:RELIANCE", "NSE", "RELIANCE", "Reliance Industries Ltd", "EQ", "Energy"),
    InstrumentDto("fb-2", "NSE:TCS", "NSE", "TCS", "Tata Consultancy Services Ltd", "EQ", "IT"),
    InstrumentDto("fb-3", "NSE:HDFCBANK", "NSE", "HDFCBANK", "HDFC Bank Ltd", "EQ", "Banking"),
    InstrumentDto("fb-4", "NSE:INFY", "NSE", "INFY", "Infosys Ltd", "EQ", "IT"),
    InstrumentDto("fb-5", "NSE:ICICIBANK", "NSE", "ICICIBANK", "ICICI Bank Ltd", "EQ", "Banking"),
    InstrumentDto("fb-6", "NSE:SBIN", "NSE", "SBIN", "State Bank of India", "EQ", "Banking"),
    InstrumentDto("fb-7", "NSE:ITC", "NSE", "ITC", "ITC Ltd", "EQ", "FMCG"),
    InstrumentDto("fb-8", "NSE:NIFTY50", "NSE", "NIFTY50", "Nifty 50 Index", "INDEX", "Index"),
    InstrumentDto("fb-9", "NSE:BANKNIFTY", "NSE", "BANKNIFTY", "Nifty Bank Index", "INDEX", "Index"),
    InstrumentDto("fb-10", "BSE:SENSEX", "BSE", "SENSEX", "S&P BSE Sensex", "INDEX", "Index"),
    InstrumentDto("fb-11", "BSE:500325", "BSE", "500325", "Reliance Industries Ltd (BSE)", "EQ", "Energy"),
    InstrumentDto("fb-12", "BSE:532540", "BSE", "532540", "Tata Consultancy Services Ltd (BSE)", "EQ", "IT"),
    InstrumentDto("fb-13", "MCX:GOLD", "MCX", "GOLD", "MCX Gold Futures", "COMM_FUT", "Commodities"),
    InstrumentDto("fb-14", "MCX:SILVER", "MCX", "SILVER", "MCX Silver Futures", "COMM_FUT", "Commodities"),
    InstrumentDto("fb-15", "MCX:CRUDEOIL", "MCX", "CRUDEOIL", "MCX Crude Oil Futures", "COMM_FUT", "Commodities"),
)

@HiltViewModel
class InstrumentAutocompleteViewModel @Inject constructor(
    private val api: StockResearchApi
) : ViewModel() {
    private val _suggestions = MutableStateFlow(FALLBACK_INSTRUMENTS)
    val suggestions = _suggestions.asStateFlow()
    private var searchJob: Job? = null

    fun search(query: String) {
        val clean = query.trim()
        val localMatches = FALLBACK_INSTRUMENTS.filter {
            clean.isEmpty() ||
                it.canonicalSymbol.contains(clean, ignoreCase = true) ||
                it.symbol.contains(clean, ignoreCase = true) ||
                it.name.contains(clean, ignoreCase = true)
        }
        _suggestions.value = localMatches

        searchJob?.cancel()
        searchJob = viewModelScope.launch {
            delay(150)
            try {
                val remote = api.getInstruments(query = clean.ifEmpty { null }, limit = 20)
                if (remote.isNotEmpty() || clean.isNotEmpty()) {
                    _suggestions.value = remote
                }
            } catch (_: Exception) {
                _suggestions.value = localMatches
            }
        }
    }
}

@Composable
fun InstrumentAutocompleteField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String = "Instrument Symbol",
    onSelect: ((InstrumentDto) -> Unit)? = null,
    autocompleteViewModel: InstrumentAutocompleteViewModel = hiltViewModel()
) {
    val suggestions by autocompleteViewModel.suggestions.collectAsState()
    var expanded by remember { mutableStateOf(false) }

    Column(modifier = modifier) {
        OutlinedTextField(
            value = value,
            onValueChange = { next ->
                val upper = next.uppercase()
                onValueChange(upper)
                expanded = true
                autocompleteViewModel.search(upper)
            },
            label = { Text(label) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        if (expanded && suggestions.isNotEmpty()) {
            Surface(
                tonalElevation = 6.dp,
                shadowElevation = 6.dp,
                shape = MaterialTheme.shapes.small,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 180.dp)
            ) {
                LazyColumn {
                    items(suggestions.take(15), key = { it.canonicalSymbol }) { inst ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onValueChange(inst.canonicalSymbol)
                                    onSelect?.invoke(inst)
                                    expanded = false
                                }
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    inst.canonicalSymbol,
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Text(
                                    inst.name,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.secondary
                                )
                            }
                            Text(
                                inst.exchange,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                        HorizontalDivider()
                    }
                }
            }
        }
    }
}
