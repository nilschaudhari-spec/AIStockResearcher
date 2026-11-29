import React from "react";

function formatLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatPrimitive(val: unknown): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (typeof val === "number") {
    return Number.isInteger(val)
      ? val.toLocaleString("en-IN")
      : val.toLocaleString("en-IN", { maximumFractionDigits: 4 });
  }
  return String(val);
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function StructuredDataCard({
  title,
  data,
}: {
  title?: string;
  data: Record<string, unknown>;
}) {
  const entries = Object.entries(data);
  const scalarEntries = entries.filter(([, v]) => !isPlainObject(v) && !Array.isArray(v));
  const complexEntries = entries.filter(([, v]) => isPlainObject(v) || Array.isArray(v));

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
      {title && <h3 className="text-sm font-semibold text-white">{title}</h3>}

      {scalarEntries.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {scalarEntries.map(([k, v]) => (
            <div key={k} className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
              <div className="text-[11px] text-slate-400">{formatLabel(k)}</div>
              <div
                className={`mt-0.5 font-mono font-semibold ${
                  typeof v === "boolean"
                    ? v
                      ? "text-emerald-300"
                      : "text-rose-300"
                    : "text-slate-100"
                }`}
              >
                {formatPrimitive(v)}
              </div>
            </div>
          ))}
        </div>
      )}

      {complexEntries.map(([k, v]) => {
        if (isPlainObject(v)) {
          return (
            <div key={k} className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {formatLabel(k)}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {Object.entries(v).map(([subK, subV]) => (
                  <div key={subK} className="rounded border border-slate-800/70 bg-slate-900/60 p-2">
                    <div className="text-[11px] text-slate-400">{formatLabel(subK)}</div>
                    <div className="mt-0.5 font-mono text-slate-200">
                      {isPlainObject(subV) || Array.isArray(subV)
                        ? `${Object.keys(subV as object).length} items`
                        : formatPrimitive(subV)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (Array.isArray(v)) {
          const rows = v as unknown[];
          if (rows.length === 0) {
            return (
              <div key={k} className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 text-slate-400">
                <span className="font-semibold text-slate-300">{formatLabel(k)}:</span> None
              </div>
            );
          }

          if (isPlainObject(rows[0])) {
            const cols = Object.keys(rows[0] as Record<string, unknown>).slice(0, 8);
            return (
              <div key={k} className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {formatLabel(k)} ({rows.length})
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      {cols.map((col) => (
                        <th key={col} className="px-2.5 py-1.5">
                          {formatLabel(col)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {rows.slice(0, 25).map((row, idx) => (
                      <tr key={idx}>
                        {cols.map((col) => (
                          <td key={col} className="px-2.5 py-1.5 font-mono text-slate-200">
                            {formatPrimitive((row as Record<string, unknown>)[col])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          return (
            <div key={k} className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {formatLabel(k)}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rows.map((item, idx) => (
                  <span
                    key={idx}
                    className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-slate-200"
                  >
                    {formatPrimitive(item)}
                  </span>
                ))}
              </div>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
