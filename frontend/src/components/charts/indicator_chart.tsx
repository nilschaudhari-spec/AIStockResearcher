"use client";

import { useState } from "react";

function formatShortDate(iso?: string): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function IndicatorChart({
  title,
  values,
  timestamps = [],
  prices = [],
  color = "#3b82f6",
}: {
  title: string;
  values: Array<number | null>;
  timestamps?: string[];
  prices?: number[];
  color?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const valid = values.filter((v): v is number => v !== null);
  if (!valid.length) return null;
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const span = max === min ? 1 : max - min;

  const coordFor = (i: number, v: number) => ({
    x: (i / Math.max(1, values.length - 1)) * 400,
    y: 90 - ((v - min) / span) * 80,
  });

  const points = values
    .map((v, i) => {
      if (v === null) return null;
      const { x, y } = coordFor(i, v);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .filter(Boolean)
    .join(" ");

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawX = e.clientX ?? e.nativeEvent?.clientX ?? rect.left;
    const ratio = Math.max(0, Math.min(1, (rawX - rect.left) / rect.width));
    let idx = Math.max(0, Math.min(values.length - 1, Math.round(ratio * Math.max(0, values.length - 1))));
    // Snap to nearest non-null point if current index is null
    if (values[idx] === null || values[idx] === undefined) {
      let best = idx;
      let bestDist = Infinity;
      values.forEach((v, i) => {
        if (typeof v === "number" && Math.abs(i - idx) < bestDist) {
          best = i;
          bestDist = Math.abs(i - idx);
        }
      });
      idx = best;
    }
    setHoveredIdx(idx);
  }

  const activeVal = hoveredIdx !== null && typeof values[hoveredIdx] === "number" ? values[hoveredIdx] : null;
  const activeCoord = hoveredIdx !== null && activeVal !== null ? coordFor(hoveredIdx, activeVal) : null;
  const activeDate = hoveredIdx !== null ? timestamps[hoveredIdx] : undefined;
  const activePrice = hoveredIdx !== null ? prices[hoveredIdx] : undefined;
  const tooltipPctX = hoveredIdx !== null ? (hoveredIdx / Math.max(1, values.length - 1)) * 100 : 0;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
      <div className="mb-1 flex flex-wrap justify-between gap-2 text-xs text-slate-400">
        <span>{title}</span>
        {activeVal !== null ? (
          <span className="font-mono text-slate-200">
            {activeDate ? `${formatShortDate(activeDate)} · ` : ""}
            {title}: <strong className="text-white">{activeVal.toFixed(2)}</strong>
            {activePrice !== undefined ? ` · Price: ₹${activePrice.toFixed(2)}` : ""}
          </span>
        ) : (
          <span>Latest: {valid[valid.length - 1].toFixed(2)}</span>
        )}
      </div>
      <div className="relative">
        <svg
          viewBox="0 0 400 100"
          className="h-24 w-full cursor-crosshair select-none"
          onPointerMove={handlePointerMove}
          onMouseMove={handlePointerMove}
          onPointerLeave={() => setHoveredIdx(null)}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <polyline fill="none" stroke={color} strokeWidth={2} points={points} />
          {activeCoord && (
            <g pointerEvents="none">
              <line x1={activeCoord.x} y1={0} x2={activeCoord.x} y2={100} stroke="#94a3b8" strokeWidth={0.8} strokeDasharray="3 3" />
              <circle cx={activeCoord.x} cy={activeCoord.y} r={3.5} fill={color} stroke="#0f172a" strokeWidth={1.5} />
            </g>
          )}
        </svg>
        {activeVal !== null && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-1 z-10 whitespace-nowrap rounded-md border border-slate-700 bg-slate-950/95 px-2 py-1 text-[11px] font-mono shadow-lg"
            style={{
              left: tooltipPctX > 65 ? undefined : `calc(${tooltipPctX}% + 8px)`,
              right: tooltipPctX > 65 ? `calc(${100 - tooltipPctX}% + 8px)` : undefined,
            }}
          >
            {activeDate && <div className="text-indigo-300">{formatShortDate(activeDate)}</div>}
            <div className="text-white">
              {title}: {activeVal.toFixed(2)}
            </div>
            {activePrice !== undefined && <div className="text-emerald-300">Price: ₹{activePrice.toFixed(2)}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
