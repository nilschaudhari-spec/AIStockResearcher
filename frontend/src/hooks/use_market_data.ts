import { useEffect, useState } from "react";
import { fetchCandles, fetchTechnicals } from "@/services/market_service";
import { CandleBar, DataFreshness } from "@/types/market";

export function useMarketData(symbol: string, timeframe = "1D") {
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [freshness, setFreshness] = useState<DataFreshness | null>(null);
  const [technicals, setTechnicals] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!symbol) return;
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([fetchCandles(symbol, timeframe), fetchTechnicals(symbol, timeframe)])
      .then(([cRes, tRes]) => {
        if (!active) return;
        setCandles(cRes.candles);
        setFreshness(cRes.freshness);
        setTechnicals(tRes);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load market data");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [symbol, timeframe]);

  return { candles, freshness, technicals, loading, error };
}
