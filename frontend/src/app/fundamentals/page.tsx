"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

export default function FundamentalsPage() {
  const [symbol, setSymbol] = useState("NSE:RELIANCE");
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    setErr(null);
    try {
      const res = await apiRequest<Record<string, unknown>>(`/fundamentals/${encodeURIComponent(symbol)}`);
      setData(res);
    } catch (e) {
      setData(null);
      setErr(e instanceof Error ? e.message : "No fundamental data available");
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Fundamental Analysis" subtitle="Financial health, valuation, profitability, and peer comparison" />
      <div className="flex gap-2 text-xs">
        <input
          value={symbol}
          onChange={(e) => setSymbol(e.target.value.toUpperCase())}
          className="rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
        />
        <button onClick={load} className="rounded bg-blue-600 px-4 py-1.5 font-semibold text-white">
          Fetch Fundamentals
        </button>
      </div>
      {err && <div className="text-xs text-amber-300">{err}</div>}
      {data && (
        <pre className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-200 overflow-auto">
          {JSON.stringify(data, null, 2)}
        </pre>
      )}
    </div>
  );
}
