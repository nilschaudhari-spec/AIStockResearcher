"use client";

import { useState } from "react";

function formatEquityDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function PerformanceChart({ curve }: { curve: Array<{ timestamp: string; equity: number }> }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  if (!curve.length) return null;

  const vals = curve.map((p) => p.equity);
  const startEquity = vals[0] || 1;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max === min ? 1 : max - min;

  const coordFor = (i: number, equity: number) => ({
    x: (i / Math.max(1, curve.length - 1)) * 600,
    y: 130 - ((equity - min) / span) * 110,
  });

  const pts = curve
    .map((p, i) => {
      const { x, y } = coordFor(i, p.equity);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawX = e.clientX ?? e.nativeEvent?.clientX ?? rect.left;
    const ratio = Math.max(0, Math.min(1, (rawX - rect.left) / rect.width));
    setHoveredIdx(Math.max(0, Math.min(curve.length - 1, Math.round(ratio * Math.max(0, curve.length - 1)))));
  }

  const active = hoveredIdx !== null ? curve[hoveredIdx] : null;
  const activeCoord = hoveredIdx !== null && active ? coordFor(hoveredIdx, active.equity) : null;
  const activeReturnPct = active ? ((active.equity - startEquity) / startEquity) * 100 : 0;
  const tooltipPctX = hoveredIdx !== null ? (hoveredIdx / Math.max(1, curve.length - 1)) * 100 : 0;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-slate-400">
        <span>Equity Curve</span>
        {active ? (
          <span className="font-mono text-slate-200">
            {formatEquityDate(active.timestamp)} · ₹{active.equity.toLocaleString("en-IN")} (
            <span className={activeReturnPct >= 0 ? "text-emerald-400" : "text-rose-400"}>
              {activeReturnPct >= 0 ? "+" : ""}
              {activeReturnPct.toFixed(2)}%
            </span>
            )
          </span>
        ) : (
          <span>Final: ₹{vals[vals.length - 1].toLocaleString("en-IN")}</span>
        )}
      </div>
      <div className="relative">
        <svg
          viewBox="0 0 600 140"
          className="h-36 w-full cursor-crosshair select-none"
          onPointerMove={handlePointerMove}
          onMouseMove={handlePointerMove}
          onPointerLeave={() => setHoveredIdx(null)}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <polyline fill="none" stroke="#10b981" strokeWidth={2.2} points={pts} />
          {activeCoord && (
            <g pointerEvents="none">
              <line x1={activeCoord.x} y1={0} x2={activeCoord.x} y2={140} stroke="#94a3b8" strokeWidth={1} strokeDasharray="3 3" />
              <line x1={0} y1={activeCoord.y} x2={600} y2={activeCoord.y} stroke="#94a3b8" strokeWidth={0.8} strokeDasharray="3 3" />
              <circle cx={activeCoord.x} cy={activeCoord.y} r={4} fill="#10b981" stroke="#0f172a" strokeWidth={1.5} />
            </g>
          )}
        </svg>
        {active && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-2 z-10 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950/95 px-2.5 py-1.5 text-[11px] font-mono shadow-xl"
            style={{
              left: tooltipPctX > 65 ? undefined : `calc(${tooltipPctX}% + 10px)`,
              right: tooltipPctX > 65 ? `calc(${100 - tooltipPctX}% + 10px)` : undefined,
            }}
          >
            <div className="text-indigo-300">{formatEquityDate(active.timestamp)}</div>
            <div className="font-semibold text-white">Equity: ₹{active.equity.toLocaleString("en-IN")}</div>
            <div className={activeReturnPct >= 0 ? "text-emerald-300" : "text-rose-300"}>
              Return: {activeReturnPct >= 0 ? "+" : ""}
              {activeReturnPct.toFixed(2)}%
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
