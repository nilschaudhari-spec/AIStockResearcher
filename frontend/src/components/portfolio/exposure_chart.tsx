"use client";

import { useState } from "react";

export function ExposureChart({ sectorAllocation }: { sectorAllocation: Record<string, number> }) {
  const [hoveredSector, setHoveredSector] = useState<string | null>(null);
  const entries = Object.entries(sectorAllocation);
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Sector Exposure (%)</h3>
        {hoveredSector && (
          <span className="font-mono text-indigo-300">
            {hoveredSector}: {sectorAllocation[hoveredSector]}%
          </span>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="text-slate-400">No sector exposure yet.</p>
      ) : (
        <div className="space-y-2">
          {entries.map(([sec, pct]) => (
            <div
              key={sec}
              onPointerEnter={() => setHoveredSector(sec)}
              onPointerLeave={() => setHoveredSector(null)}
              className="rounded p-1 transition hover:bg-slate-800/50"
            >
              <div className="flex justify-between text-slate-300">
                <span>{sec}</span>
                <span className="font-mono">{pct}%</span>
              </div>
              <div className="mt-1 h-2 rounded bg-slate-800">
                <div
                  style={{ width: `${Math.min(100, pct)}%` }}
                  className={`h-2 rounded transition-colors ${hoveredSector === sec ? "bg-indigo-400" : "bg-blue-500"}`}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
