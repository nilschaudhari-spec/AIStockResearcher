"use client";

import { useEffect, useState } from "react";
import { AgentActivity } from "@/components/dashboard/agent_activity";
import { MarketBreadth } from "@/components/dashboard/market_breadth";
import { MarketOverview } from "@/components/dashboard/market_overview";
import { NewsSummary } from "@/components/dashboard/news_summary";
import { ScannerSummary } from "@/components/dashboard/scanner_summary";
import { SectorHeatmap } from "@/components/dashboard/sector_heatmap";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";
import { runScanner } from "@/services/scanner_service";
import { ScannerResultItem } from "@/types/scanner";

interface QuoteResp {
  canonical_symbol: string;
  last_price: number;
  change_pct: number;
}

export default function DashboardPage() {
  const [indices, setIndices] = useState<Array<{ name: string; symbol: string; price: number; changePct: number }>>([]);
  const [sectors, setSectors] = useState<Array<{ sector: string; changePct: number }>>([]);
  const [regimeLabel, setRegimeLabel] = useState<string>("Not computed");
  const [advances, setAdvances] = useState(0);
  const [declines, setDeclines] = useState(0);
  const [scanItems, setScanItems] = useState<ScannerResultItem[]>([]);
  const [news, setNews] = useState<Array<Record<string, unknown>>>([]);
  const [workflows, setWorkflows] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    const tracked: Array<[string, string]> = [
      ["Nifty 50", "NSE:NIFTY50"],
      ["Reliance", "NSE:RELIANCE"],
      ["TCS", "NSE:TCS"],
      ["MCX Gold", "MCX:GOLD"],
    ];

    Promise.allSettled(
      tracked.map(async ([name, symbol]) => {
        const q = await apiRequest<QuoteResp>(`/market-data/quote/${encodeURIComponent(symbol)}`);
        return { name, symbol, price: q.last_price, changePct: q.change_pct };
      })
    ).then((results) => {
      const loaded = results
        .filter((r): r is PromiseFulfilledResult<{ name: string; symbol: string; price: number; changePct: number }> => r.status === "fulfilled")
        .map((r) => r.value);
      setIndices(loaded);
    });

    apiRequest<{
      regime: string;
      breadth: { advances: number; declines: number };
      top_sectors: Array<{ sector: string; avg_return_pct: number }>;
    }>("/market-data/regime")
      .then((reg) => {
        setRegimeLabel(reg.regime);
        setAdvances(reg.breadth.advances);
        setDeclines(reg.breadth.declines);
        setSectors(reg.top_sectors.map((s) => ({ sector: s.sector, changePct: s.avg_return_pct })));
      })
      .catch(() => { });

    runScanner({ filters: { timeframe: "1D" }, page: 1, page_size: 10 })
      .then((res) => setScanItems(res.results))
      .catch(() => { });
    apiRequest<{ articles: Array<Record<string, unknown>> }>("/news")
      .then((res) => setNews(res.articles))
      .catch(() => { });
    apiRequest<Array<Record<string, unknown>>>("/agents/workflows")
      .then(setWorkflows)
      .catch(() => { });
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Indian Market Intelligence Dashboard"
        subtitle={`NSE · BSE · MCX live stored quotes, regime (${regimeLabel}), breadth, scanner & AI workflows`}
      />
      {indices.length > 0 ? (
        <MarketOverview indices={indices} />
      ) : (
        <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-4 text-xs text-slate-400">
          No stored market quotes loaded yet. Sign in and seed sample historical data from Admin or ingest OHLCV via API.
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <MarketBreadth advances={advances} declines={declines} />
        <SectorHeatmap sectors={sectors} />
        <ScannerSummary items={scanItems} />
        <NewsSummary articles={news} />
      </div>
      <AgentActivity workflows={workflows} />
    </div>
  );
}
