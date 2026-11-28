package com.naam.stockresearch.data.repository

import com.naam.stockresearch.core.database.CachedInstrumentEntity
import com.naam.stockresearch.core.preferences.TokenPreferences
import com.naam.stockresearch.data.api.StockResearchApi
import com.naam.stockresearch.data.datasource.LocalInstrumentDataSource
import com.naam.stockresearch.data.model.LoginRequest
import com.naam.stockresearch.data.model.ResearchRunRequestDto
import com.naam.stockresearch.data.model.ScannerRunRequestDto
import com.naam.stockresearch.domain.model.MarketInstrument
import com.naam.stockresearch.domain.model.ScanSignal
import com.naam.stockresearch.domain.repository.MarketRepository
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class MarketRepositoryImpl @Inject constructor(
    private val api: StockResearchApi,
    private val localDataSource: LocalInstrumentDataSource,
    private val tokenPreferences: TokenPreferences
) : MarketRepository {

    override suspend fun login(email: String, password: String): Result<Unit> = runCatching {
        val tokens = api.login(LoginRequest(email, password))
        tokenPreferences.saveTokens(tokens.accessToken, tokens.refreshToken)
    }

    override suspend fun loadInstruments(exchange: String?): Result<List<MarketInstrument>> = runCatching {
        try {
            val remote = api.getInstruments(exchange)
            localDataSource.saveAll(
                remote.map {
                    CachedInstrumentEntity(
                        canonicalSymbol = it.canonicalSymbol,
                        exchange = it.exchange,
                        symbol = it.symbol,
                        name = it.name,
                        instrumentType = it.instrumentType,
                        sector = it.sector
                    )
                }
            )
            remote.map {
                MarketInstrument(it.canonicalSymbol, it.exchange, it.symbol, it.name, it.instrumentType, it.sector)
            }
        } catch (e: Exception) {
            val cached = localDataSource.getCached()
            if (cached.isNotEmpty()) {
                cached.map {
                    MarketInstrument(it.canonicalSymbol, it.exchange, it.symbol, it.name, it.instrumentType, it.sector)
                }
            } else {
                throw e
            }
        }
    }

    override suspend fun runScan(profileId: String?): Result<List<ScanSignal>> = runCatching {
        val res = api.runScanner(ScannerRunRequestDto(profileId = profileId))
        res.results.map {
            ScanSignal(
                canonicalSymbol = it.canonicalSymbol,
                exchange = it.exchange,
                price = it.price,
                changePct = it.changePct,
                trend = it.trend,
                pattern = it.pattern,
                researchScore = it.researchScore,
                riskScore = it.riskScore,
                trigger = it.trigger
            )
        }
    }

    override suspend fun runAiResearch(symbol: String, prompt: String): Result<Map<String, Any>> = runCatching {
        api.runResearch(ResearchRunRequestDto(symbol, prompt)).report
    }
}
