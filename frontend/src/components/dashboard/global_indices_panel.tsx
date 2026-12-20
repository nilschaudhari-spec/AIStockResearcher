"use client";

import { useState } from "react";

export interface GlobalIndexQuote {
  name: string;
  ticker: string;
  region: "US" | "Europe" | "Asia" | "Macro" | string;
  last_price: number;
  prev_close: number;
  change_pct: number;
  timestamp: string;
  provider: string;
}

export interface GiftNiftyInfo {
  name: string;
  symbol: string;
  status: string;
  last_price: number | null;
  change_pct: number | null;
  message: string;
  reference_nifty?: { last_price: number; change_pct: number; timestamp: string } | null;
  reference_sensex?: { last_price: number; change_pct: number; timestamp: string } | null;
  india_vix?: { last_price: number; change_pct: number; timestamp: string } | null;
}

export function GlobalIndicesPanel({
  giftNifty,
  indices,
}: {
  giftNifty?: GiftNiftyInfo | null;
  indices: GlobalIndexQuote[];
}) {
  const [region, setRegion] = useState<"All" | "US" | "Europe" | "Asia" | "Macro">("All");
  const visible = region === "All" ? indices : indices.filter((i) => i.region === region);

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">GIFT Nifty & Major Global Indices</h3>
          <p className="text-[11px] text-slate-400">
            Live global equity markets, volatility, commodities & currency cues (Yahoo Finance 1D change)
          </p>
        </div>
        <div className="flex flex-wrap gap-1 text-[11px]">
          {(["All", "US", "Europe", "Asia", "Macro"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRegion(r)}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                region === r ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {r === "Macro" ? "Macro / FX" : r}
            </button>
          ))}
        </div>
      </div>

      {/* GIFT Nifty spotlight */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-amber-500/30 bg-amber-950/25 p-3 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-200">GIFT Nifty (NSE IX)</span>
            <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              {giftNifty?.last_price ? "Live" : "Licensed Feed Required"}
            </span>
          </div>
          {giftNifty?.last_price ? (
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold text-white">
                {giftNifty.last_price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
              <span
                className={`text-xs font-semibold ${
                  (giftNifty.change_pct ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {(giftNifty.change_pct ?? 0) >= 0 ? "+" : ""}
                {(giftNifty.change_pct ?? 0).toFixed(2)}%
              </span>
            </div>
          ) : (
            <p className="mt-1.5 text-[11px] leading-relaxed text-amber-100/80">
              {giftNifty?.message ||
                "No free direct live GIFT Nifty futures feed is available. Connect an NSE IX / licensed broker feed for live GIFT Nifty prints."}
            </p>
          )}
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
          <div className="text-[11px] text-slate-400">Nifty 50 Spot (Ref)</div>
          {giftNifty?.reference_nifty ? (
            <>
              <div className="mt-1 text-base font-bold text-white">
                {giftNifty.reference_nifty.last_price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </div>
              <div
                className={`text-xs font-semibold ${
                  giftNifty.reference_nifty.change_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {giftNifty.reference_nifty.change_pct >= 0 ? "+" : ""}
                {giftNifty.reference_nifty.change_pct.toFixed(2)}% (1D)
              </div>
            </>
          ) : (
            <div className="mt-1 text-xs text-slate-500">Unavailable</div>
          )}
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
          <div className="text-[11px] text-slate-400">India VIX (Fear Gauge)</div>
          {giftNifty?.india_vix ? (
            <>
              <div className="mt-1 text-base font-bold text-white">
                {giftNifty.india_vix.last_price.toFixed(2)}
              </div>
              <div
                className={`text-xs font-semibold ${
                  giftNifty.india_vix.change_pct >= 0 ? "text-rose-400" : "text-emerald-400"
                }`}
              >
                {giftNifty.india_vix.change_pct >= 0 ? "+" : ""}
                {giftNifty.india_vix.change_pct.toFixed(2)}% (1D)
              </div>
            </>
          ) : (
            <div className="mt-1 text-xs text-slate-500">Unavailable</div>
          )}
        </div>
      </div>

      {/* Global indices grid */}
      {visible.length === 0 ? (
        <p className="text-xs text-slate-400">Sign in to load live global market indices.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {visible.map((idx) => (
            <div
              key={idx.ticker}
              className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate font-semibold text-white" title={idx.name}>
                  {idx.name}
                </span>
                <span className="text-[10px] text-slate-500">{idx.region}</span>
              </div>
              <div className="mt-1 text-sm font-bold text-slate-100">
                {idx.last_price.toLocaleString("en-US", { maximumFractionDigits: 2 })}
              </div>
              <div
                className={`mt-0.5 text-[11px] font-semibold ${
                  idx.change_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {idx.change_pct >= 0 ? "+" : ""}
                {idx.change_pct.toFixed(2)}%
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
