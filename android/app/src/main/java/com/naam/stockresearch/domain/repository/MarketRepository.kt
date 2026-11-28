package com.naam.stockresearch.domain.repository

import com.naam.stockresearch.domain.model.MarketInstrument
import com.naam.stockresearch.domain.model.ScanSignal

interface MarketRepository {
    suspend fun login(email: String, password: String): Result<Unit>
    suspend fun loadInstruments(exchange: String? = null): Result<List<MarketInstrument>>
    suspend fun runScan(profileId: String? = null): Result<List<ScanSignal>>
    suspend fun runAiResearch(symbol: String, prompt: String): Result<Map<String, Any>>
}
