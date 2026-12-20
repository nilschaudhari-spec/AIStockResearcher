"use client";

import { useState } from "react";
import { CandleBar } from "@/types/market";

function formatShortDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function VolumeChart({ candles }: { candles: CandleBar[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const view = candles.slice(-60);
  if (!view.length) return null;
  const maxVol = Math.max(...view.map((c) => c.volume), 1);
  const active = hoveredIdx !== null ? view[hoveredIdx] : null;
  const tooltipPctX = hoveredIdx !== null ? ((hoveredIdx + 0.5) / view.length) * 100 : 0;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
      <div className="mb-1 flex flex-wrap justify-between gap-2 text-xs text-slate-400">
        <span>Volume Histogram</span>
        {active && (
          <span className="font-mono text-slate-200">
            {formatShortDate(active.timestamp)} · Vol: {active.volume.toLocaleString("en-IN")} · Price: ₹
            {active.close.toFixed(2)}
          </span>
        )}
      </div>
      <div className="relative flex h-16 items-end gap-0.5" onPointerLeave={() => setHoveredIdx(null)}>
        {view.map((c, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={c.timestamp + idx}
              onPointerEnter={() => setHoveredIdx(idx)}
              style={{ height: `${Math.max(4, (c.volume / maxVol) * 100)}%` }}
              className={`flex-1 cursor-crosshair rounded-t transition-opacity ${
                c.close >= c.open ? "bg-emerald-500/70" : "bg-rose-500/70"
              } ${hoveredIdx !== null && !isHovered ? "opacity-45" : "opacity-100"}`}
            />
          );
        })}
        {active && (
          <div
            role="tooltip"
            className="pointer-events-none absolute -top-12 z-10 whitespace-nowrap rounded-md border border-slate-700 bg-slate-950/95 px-2 py-1 text-[11px] font-mono shadow-lg"
            style={{
              left: tooltipPctX > 65 ? undefined : `${tooltipPctX}%`,
              right: tooltipPctX > 65 ? `${100 - tooltipPctX}%` : undefined,
            }}
          >
            <div className="text-indigo-300">{formatShortDate(active.timestamp)}</div>
            <div className="text-white">
              Vol: {active.volume.toLocaleString("en-IN")} · ₹{active.close.toFixed(2)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
