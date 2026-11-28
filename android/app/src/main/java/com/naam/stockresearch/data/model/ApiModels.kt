package com.naam.stockresearch.data.model

import com.google.gson.annotations.SerializedName

data class LoginRequest(val email: String, val password: String)

data class TokenResponse(
    @SerializedName("access_token") val accessToken: String,
    @SerializedName("refresh_token") val refreshToken: String,
    @SerializedName("expires_in_minutes") val expiresInMinutes: Int
)

data class InstrumentDto(
    val id: String,
    @SerializedName("canonical_symbol") val canonicalSymbol: String,
    val exchange: String,
    val symbol: String,
    val name: String,
    @SerializedName("instrument_type") val instrumentType: String,
    val sector: String
)

data class ScannerRunRequestDto(
    @SerializedName("profile_id") val profileId: String? = null,
    val page: Int = 1,
    @SerializedName("page_size") val pageSize: Int = 20
)

data class ScannerItemDto(
    @SerializedName("canonical_symbol") val canonicalSymbol: String,
    val exchange: String,
    val price: Double,
    @SerializedName("change_pct") val changePct: Double,
    val trend: String,
    val pattern: String,
    @SerializedName("research_score") val researchScore: Double,
    @SerializedName("risk_score") val riskScore: Double,
    val trigger: String
)

data class ScannerResponseDto(
    val total: Int,
    val results: List<ScannerItemDto>
)

data class ResearchRunRequestDto(
    @SerializedName("canonical_symbol") val canonicalSymbol: String,
    @SerializedName("request_text") val requestText: String,
    val timeframe: String = "1D"
)

data class ResearchRunResponseDto(
    @SerializedName("report_id") val reportId: String,
    @SerializedName("workflow_id") val workflowId: String,
    val status: String,
    val report: Map<String, Any>
)

data class PaperOrderRequestDto(
    @SerializedName("canonical_symbol") val canonicalSymbol: String,
    val side: String,
    val quantity: Int,
    val price: Double
)
