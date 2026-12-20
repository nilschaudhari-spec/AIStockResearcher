"use client";

import { useState } from "react";

export interface SectorItem {
  sector: string;
  changePct: number;
  lastPrice?: number;
  ticker?: string;
}

export function SectorHeatmap({ sectors }: { sectors: SectorItem[] }) {
  const [filter, setFilter] = useState<"all" | "gainers" | "losers">("all");
  const sorted = [...sectors].sort((a, b) => b.changePct - a.changePct);
  const filtered = sorted.filter((s) => {
    if (filter === "gainers") return s.changePct > 0;
    if (filter === "losers") return s.changePct < 0;
    return true;
  });

  const gainCount = sectors.filter((s) => s.changePct > 0).length;
  const lossCount = sectors.filter((s) => s.changePct < 0).length;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">
            All Sector Performance ({sectors.length})
          </h3>
          <p className="text-[11px] text-slate-400">
            {gainCount} Advancing · {lossCount} Declining (1D live index change)
          </p>
        </div>
        <div className="flex gap-1 text-[11px]">
          {(["all", "gainers", "losers"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`rounded-md px-2.5 py-1 font-medium capitalize transition ${
                filter === tab
                  ? "bg-blue-600 text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-xs text-slate-400">No sector indices available for this filter.</p>
      ) : (
        <div className="grid max-h-[340px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
          {filtered.map((s) => {
            const strong = Math.abs(s.changePct) >= 1.5;
            const cls =
              s.changePct >= 0
                ? strong
                  ? "border-emerald-500/40 bg-emerald-950/80 text-emerald-200"
                  : "border-emerald-800/40 bg-emerald-950/45 text-emerald-200"
                : strong
                  ? "border-rose-500/40 bg-rose-950/80 text-rose-200"
                  : "border-rose-800/40 bg-rose-950/45 text-rose-200";
            return (
              <div key={s.sector} className={`rounded-lg border p-2.5 text-xs ${cls}`}>
                <div className="truncate font-semibold text-white" title={s.sector}>
                  {s.sector}
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-1">
                  <span className="font-bold">
                    {s.changePct >= 0 ? "+" : ""}
                    {s.changePct.toFixed(2)}%
                  </span>
                  {typeof s.lastPrice === "number" && (
                    <span className="text-[10px] opacity-80">
                      {s.lastPrice.toLocaleString("en-IN", { maximumFractionDigits: 1 })}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
