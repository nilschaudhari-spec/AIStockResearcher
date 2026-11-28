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

export default function DashboardPage() {
  const [scanItems, setScanItems] = useState<ScannerResultItem[]>([]);
  const [news, setNews] = useState<Array<Record<string, unknown>>>([]);
  const [workflows, setWorkflows] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    runScanner({ filters: { timeframe: "1D" }, page: 1, page_size: 10 })
      .then((res) => setScanItems(res.results))
      .catch(() => {});
    apiRequest<{ articles: Array<Record<string, unknown>> }>("/news")
      .then((res) => setNews(res.articles))
      .catch(() => {});
    apiRequest<Array<Record<string, unknown>>>("/agents/workflows")
      .then(setWorkflows)
      .catch(() => {});
  }, []);

  const advances = scanItems.filter((i) => i.change_pct > 0).length;
  const declines = scanItems.filter((i) => i.change_pct < 0).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Indian Market Intelligence Dashboard"
        subtitle="NSE · BSE · MCX overview, market breadth, scanner alerts, news & AI workflows"
      />
      <MarketOverview
        indices={[
          { name: "Nifty 50", symbol: "NSE:NIFTY50", price: 24410, changePct: 0.42 },
          { name: "BSE Sensex", symbol: "BSE:SENSEX", price: 80120, changePct: 0.38 },
          { name: "Nifty Bank", symbol: "NSE:BANKNIFTY", price: 52180, changePct: 0.61 },
          { name: "MCX Gold", symbol: "MCX:GOLD", price: 76540, changePct: -0.15 },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <MarketBreadth advances={advances || 6} declines={declines || 4} />
        <SectorHeatmap
          sectors={[
            { sector: "IT", changePct: 1.24 },
            { sector: "Banking", changePct: 0.85 },
            { sector: "Energy", changePct: 0.41 },
            { sector: "Infrastructure", changePct: 0.92 },
            { sector: "Telecom", changePct: -0.31 },
            { sector: "Precious Metals", changePct: -0.15 },
          ]}
        />
        <ScannerSummary items={scanItems} />
        <NewsSummary articles={news} />
      </div>
      <AgentActivity workflows={workflows} />
    </div>
  );
}
