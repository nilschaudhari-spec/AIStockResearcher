"use client";

import { useState } from "react";
import { CandleBar } from "@/types/market";
import { minMaxPrices } from "@/utils/chart_utils";

function formatBarDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const isMidnightUtc = dt.getUTCHours() === 0 && dt.getUTCMinutes() === 0;
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(isMidnightUtc ? {} : { hour: "2-digit", minute: "2-digit" }),
  });
}

export function CandlestickChart({ candles, height = 280 }: { candles: CandleBar[]; height?: number }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!candles.length) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/50 text-xs text-slate-400">
        No candle data available for chart.
      </div>
    );
  }

  const view = candles.slice(-60);
  const { min, max } = minMaxPrices(view);
  const span = max === min ? 1 : max - min;
  const width = 720;
  const step = width / view.length;
  const y = (price: number) => height - 20 - ((price - min) / span) * (height - 40);

  const activeBar = hoveredIdx !== null && view[hoveredIdx] ? view[hoveredIdx] : null;
  const activeX = hoveredIdx !== null ? hoveredIdx * step + step / 2 : 0;
  const activeY = activeBar ? y(activeBar.close) : 0;
  const tooltipPctX = hoveredIdx !== null ? ((hoveredIdx + 0.5) / view.length) * 100 : 0;

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawX = e.clientX ?? e.nativeEvent?.clientX ?? rect.left;
    const relX = Math.max(0, Math.min(rect.width - 1, rawX - rect.left));
    const idx = Math.floor((relX / rect.width) * view.length);
    setHoveredIdx(Math.max(0, Math.min(view.length - 1, idx)));
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>OHLC Candlestick Chart ({view.length} bars)</span>
        {activeBar ? (
          <span className="font-mono text-slate-200">
            {formatBarDate(activeBar.timestamp)} · O: ₹{activeBar.open.toFixed(2)} · H: ₹{activeBar.high.toFixed(2)} · L: ₹
            {activeBar.low.toFixed(2)} · C: <strong className={activeBar.close >= activeBar.open ? "text-emerald-400" : "text-rose-400"}>₹{activeBar.close.toFixed(2)}</strong>
          </span>
        ) : (
          <span>
            Low: ₹{min.toFixed(2)} · High: ₹{max.toFixed(2)}
          </span>
        )}
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full cursor-crosshair overflow-visible select-none"
          onPointerMove={handlePointerMove}
          onMouseMove={handlePointerMove}
          onPointerLeave={() => setHoveredIdx(null)}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {view.map((c, idx) => {
            const x = idx * step + step / 2;
            const up = c.close >= c.open;
            const color = up ? "#10b981" : "#f43f5e";
            const top = y(Math.max(c.open, c.close));
            const bot = y(Math.min(c.open, c.close));
            const bodyH = Math.max(2, bot - top);
            const isHovered = hoveredIdx === idx;
            return (
              <g key={c.timestamp + idx} opacity={hoveredIdx !== null && !isHovered ? 0.55 : 1}>
                <line x1={x} y1={y(c.high)} x2={x} y2={y(c.low)} stroke={color} strokeWidth={isHovered ? 2 : 1.2} />
                <rect
                  x={x - Math.max(2, step * 0.3)}
                  y={top}
                  width={Math.max(4, step * 0.6)}
                  height={bodyH}
                  fill={color}
                  rx={1}
                />
              </g>
            );
          })}

          {activeBar && (
            <g pointerEvents="none">
              <line x1={activeX} y1={0} x2={activeX} y2={height} stroke="#94a3b8" strokeWidth={1} strokeDasharray="3 3" />
              <line x1={0} y1={activeY} x2={width} y2={activeY} stroke="#94a3b8" strokeWidth={1} strokeDasharray="3 3" />
              <circle cx={activeX} cy={activeY} r={4} fill="#38bdf8" stroke="#0f172a" strokeWidth={1.5} />
            </g>
          )}
        </svg>

        {activeBar && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-2 z-10 w-44 rounded-lg border border-slate-700 bg-slate-950/95 p-2.5 text-[11px] shadow-xl"
            style={{
              left: tooltipPctX > 65 ? undefined : `calc(${tooltipPctX}% + 10px)`,
              right: tooltipPctX > 65 ? `calc(${100 - tooltipPctX}% + 10px)` : undefined,
            }}
          >
            <div className="font-semibold text-indigo-300">{formatBarDate(activeBar.timestamp)}</div>
            <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-slate-300">
              <span>Open</span>
              <span className="text-right text-white">₹{activeBar.open.toFixed(2)}</span>
              <span>High</span>
              <span className="text-right text-emerald-300">₹{activeBar.high.toFixed(2)}</span>
              <span>Low</span>
              <span className="text-right text-rose-300">₹{activeBar.low.toFixed(2)}</span>
              <span>Close</span>
              <span className="text-right font-semibold text-white">₹{activeBar.close.toFixed(2)}</span>
              <span>Vol</span>
              <span className="text-right text-slate-200">{activeBar.volume.toLocaleString("en-IN")}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
