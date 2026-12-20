import { BacktestResponse } from "@/types/backtest";
import { formatINR } from "@/utils/formatters";

export function BacktestResultsPanel({ data }: { data: BacktestResponse }) {
  const m = data.metrics;
  const stats = [
    ["Total Return", `${m.total_return_pct}%`],
    ["CAGR", `${m.cagr_pct}%`],
    ["Sharpe Ratio", String(m.sharpe_ratio)],
    ["Sortino Ratio", String(m.sortino_ratio)],
    ["Win Rate", `${m.win_rate_pct}%`],
    ["Profit Factor", String(m.profit_factor)],
    ["Max Drawdown", `${m.max_drawdown_pct}%`],
    ["Trades", String(m.total_trades)],
  ];

  const caLog = data.corporate_action_log ?? [];
  const caCash = data.corporate_action_cash_summary;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, val]) => (
          <div key={label} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-xs text-slate-400">{label}</div>
            <div className="mt-1 text-base font-bold text-white">{val}</div>
          </div>
        ))}
      </div>

      {caCash && (caLog.length > 0 || caCash.dividends_received > 0 || caCash.rights_cash_outflow > 0) && (
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Corporate Action Adjustments</h3>
            {data.corporate_action_mode && (
              <span className="rounded-full border border-indigo-700/60 bg-indigo-950/50 px-2.5 py-0.5 text-[11px] text-indigo-300">
                Mode: {data.corporate_action_mode.replace(/_/g, " ")}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-2.5">
              <div className="text-[11px] text-slate-400">Dividends Received</div>
              <div className="mt-0.5 font-mono font-semibold text-emerald-300">
                {formatINR(caCash.dividends_received)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-2.5">
              <div className="text-[11px] text-slate-400">Rights Subscription Outflow</div>
              <div className="mt-0.5 font-mono font-semibold text-amber-300">
                {formatINR(caCash.rights_cash_outflow)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-2.5">
              <div className="text-[11px] text-slate-400">Fractional Cash-in-Lieu</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-100">
                {formatINR(caCash.fractional_cash_in_lieu)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-2.5">
              <div className="text-[11px] text-slate-400">Demerger Cash Credit</div>
              <div className="mt-0.5 font-mono font-semibold text-indigo-300">
                {formatINR(caCash.demerger_cash_credit)}
              </div>
            </div>
          </div>

          {caLog.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="px-2.5 py-2">Ex-Date</th>
                    <th className="px-2.5 py-2">Type</th>
                    <th className="px-2.5 py-2">Description</th>
                    <th className="px-2.5 py-2">Price Factor</th>
                    <th className="px-2.5 py-2">Qty</th>
                    <th className="px-2.5 py-2">Avg Cost</th>
                    <th className="px-2.5 py-2">TERP</th>
                    <th className="px-2.5 py-2">Cash Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {caLog.map((ev, idx) => (
                    <tr key={`${ev.ex_date}-${ev.type}-${idx}`}>
                      <td className="px-2.5 py-1.5 font-mono text-slate-300">{ev.ex_date}</td>
                      <td className="px-2.5 py-1.5 capitalize text-indigo-300">{ev.type.replace(/_/g, " ")}</td>
                      <td className="px-2.5 py-1.5 text-slate-200">{ev.description}</td>
                      <td className="px-2.5 py-1.5 font-mono text-slate-200">{ev.price_factor}</td>
                      <td className="px-2.5 py-1.5 font-mono text-slate-200">
                        {ev.qty_before} → {ev.qty_after}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono text-slate-200">
                        {formatINR(ev.entry_price_before)} → {formatINR(ev.entry_price_after)}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono text-slate-300">
                        {ev.terp != null ? formatINR(ev.terp) : "—"}
                      </td>
                      <td
                        className={`px-2.5 py-1.5 font-mono font-semibold ${
                          ev.cash_delta > 0
                            ? "text-emerald-300"
                            : ev.cash_delta < 0
                              ? "text-amber-300"
                              : "text-slate-400"
                        }`}
                      >
                        {ev.cash_delta > 0 ? `+${formatINR(ev.cash_delta)}` : formatINR(ev.cash_delta)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
