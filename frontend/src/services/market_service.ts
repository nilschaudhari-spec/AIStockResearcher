import { apiRequest } from "@/services/api_client";
import { CandleBar, DataFreshness, Instrument } from "@/types/market";

export async function fetchInstruments(exchange?: string, query = "") {
  const params = new URLSearchParams();
  if (exchange) params.set("exchange", exchange);
  if (query) params.set("q", query);
  return apiRequest<Instrument[]>(`/instruments?${params.toString()}`);
}

export async function fetchCandles(symbol: string, timeframe = "1D") {
  return apiRequest<{
    canonical_symbol: string;
    timeframe: string;
    count: number;
    freshness: DataFreshness;
    candles: CandleBar[];
  }>(`/market-data/candles/${encodeURIComponent(symbol)}?timeframe=${timeframe}`);
}

export async function fetchTechnicals(symbol: string, timeframe = "1D") {
  return apiRequest<Record<string, unknown>>(
    `/technical-analysis/${encodeURIComponent(symbol)}?timeframe=${timeframe}`
  );
}

export async function fetchPatterns(symbol: string, timeframe = "1D") {
  return apiRequest<Record<string, unknown>>(
    `/patterns/${encodeURIComponent(symbol)}?timeframe=${timeframe}`
  );
}
