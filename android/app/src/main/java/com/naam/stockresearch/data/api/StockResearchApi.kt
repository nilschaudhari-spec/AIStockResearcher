package com.naam.stockresearch.data.api

import com.naam.stockresearch.data.model.InstrumentDto
import com.naam.stockresearch.data.model.LoginRequest
import com.naam.stockresearch.data.model.PaperOrderRequestDto
import com.naam.stockresearch.data.model.ResearchRunRequestDto
import com.naam.stockresearch.data.model.ResearchRunResponseDto
import com.naam.stockresearch.data.model.ScannerResponseDto
import com.naam.stockresearch.data.model.ScannerRunRequestDto
import com.naam.stockresearch.data.model.TokenResponse
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

interface StockResearchApi {
    @POST("auth/login")
    suspend fun login(@Body request: LoginRequest): TokenResponse

    @GET("instruments")
    suspend fun getInstruments(@Query("exchange") exchange: String? = null): List<InstrumentDto>

    @POST("scanner/run")
    suspend fun runScanner(@Body request: ScannerRunRequestDto): ScannerResponseDto

    @POST("research/run")
    suspend fun runResearch(@Body request: ResearchRunRequestDto): ResearchRunResponseDto

    @GET("technical-analysis/{symbol}")
    suspend fun getTechnicals(@Path("symbol") symbol: String): Map<String, Any>

    @GET("news")
    suspend fun getNews(@Query("symbol") symbol: String? = null): Map<String, Any>

    @GET("portfolio")
    suspend fun getPortfolios(): List<Map<String, Any>>

    @GET("paper-trading/account")
    suspend fun getPaperAccount(): Map<String, Any>

    @POST("paper-trading/orders")
    suspend fun submitPaperOrder(@Body order: PaperOrderRequestDto): Map<String, Any>

    @GET("trade-journal")
    suspend fun getJournal(): Map<String, Any>

    @GET("alerts")
    suspend fun getAlerts(): List<Map<String, Any>>
}
