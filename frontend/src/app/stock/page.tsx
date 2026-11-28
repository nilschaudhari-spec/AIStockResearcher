"use client";

import { useState } from "react";
import { CandlestickChart } from "@/components/charts/candlestick_chart";
import { ChartToolbar } from "@/components/charts/chart_toolbar";
import { VolumeChart } from "@/components/charts/volume_chart";
import { DataStatusBadge } from "@/components/common/data_status";
import { PageHeader } from "@/components/layout/page_header";
import { useMarketData } from "@/hooks/use_market_data";

export default function StockPage() {
  const [symbol, setSymbol] = useState("NSE:RELIANCE");
  const [timeframe, setTimeframe] = useState("1D");
  const { candles, freshness, technicals, loading, error } = useMarketData(symbol, timeframe);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Stock Technical & Chart Workspace"
        subtitle="Interactive OHLCV candlesticks, multi-timeframe indicators & support/resistance levels"
        actions={<DataStatusBadge freshness={freshness} />}
      />
      <div className="flex gap-2 text-xs">
        <input
          value={symbol}
          onChange={(e) => setSymbol(e.target.value.toUpperCase())}
          className="rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
        />
      </div>
      <ChartToolbar symbol={symbol} timeframe={timeframe} onTimeframeChange={setTimeframe} />
      {loading && <div className="text-xs text-slate-400">Loading chart data...</div>}
      {error && <div className="text-xs text-rose-400">{error}</div>}
      <CandlestickChart candles={candles} />
      <VolumeChart candles={candles} />
      {technicals && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
          <div className="mb-2 font-semibold text-white">
            Trend: {String(technicals.trend)} · Technical Score: {String(technicals.technical_score)}/100
          </div>
          <pre className="max-h-60 overflow-auto text-slate-300">
            {JSON.stringify(technicals.indicators, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
