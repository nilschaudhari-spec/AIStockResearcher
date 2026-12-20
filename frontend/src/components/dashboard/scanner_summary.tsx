import { ScannerResultItem } from "@/types/scanner";

function recStyles(rec: string): string {
  if (rec === "BUY") return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  if (rec === "SELL") return "border-rose-500/40 bg-rose-500/15 text-rose-300";
  return "border-amber-500/40 bg-amber-500/15 text-amber-300";
}

function fmtInr(v?: number): string {
  if (typeof v !== "number" || Number.isNaN(v) || v <= 0) return "—";
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function ScannerSummary({ items }: { items: ScannerResultItem[] }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-2">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Scanner Signals (Buy / Hold / Sell with Entry, Exit & Stop-Loss)
          </h3>
          <p className="text-[11px] text-slate-400">
            Deterministic ATR & trend-based research levels for paper trading & study — not guaranteed advice.
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400">Sign in or run a scan to view actionable research signals.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wide text-slate-400">
                <th className="py-2 pr-3">Instrument</th>
                <th className="py-2 pr-3">Signal</th>
                <th className="py-2 pr-3">LTP</th>
                <th className="py-2 pr-3">Entry Zone</th>
                <th className="py-2 pr-3">Exit / Target</th>
                <th className="py-2 pr-3">Stop-Loss</th>
                <th className="py-2 pr-3">R:R</th>
                <th className="py-2">Score & Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {items.slice(0, 8).map((item) => {
                const rec = (item.recommendation || "HOLD").toUpperCase();
                return (
                  <tr key={item.canonical_symbol} className="align-top hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-white">{item.canonical_symbol}</div>
                      <div className="text-[11px] text-slate-400">{item.trigger}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${recStyles(rec)}`}
                      >
                        {rec}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-slate-200">{fmtInr(item.price)}</td>
                    <td className="py-2.5 pr-3 text-slate-200">
                      {item.entry_zone || fmtInr(item.entry_price)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-emerald-300">{fmtInr(item.target_price)}</td>
                    <td className="py-2.5 pr-3 font-medium text-rose-300">{fmtInr(item.stop_loss)}</td>
                    <td className="py-2.5 pr-3 text-sky-300">
                      {item.risk_reward_ratio ? `1:${item.risk_reward_ratio.toFixed(1)}` : "—"}
                    </td>
                    <td className="py-2.5">
                      <div className="text-blue-400">Score {item.research_score}</div>
                      {item.signal_reason && (
                        <div className="mt-0.5 max-w-[260px] text-[11px] leading-snug text-slate-400">
                          {item.signal_reason}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
