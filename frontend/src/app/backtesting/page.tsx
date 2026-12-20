"use client";

import { useEffect, useState } from "react";
import { BacktestResultsPanel } from "@/components/backtesting/backtest_results";
import { PerformanceChart } from "@/components/backtesting/performance_chart";
import { StrategyForm } from "@/components/backtesting/strategy_form";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";
import { BacktestResponse, CorporateActionInput } from "@/types/backtest";

export default function BacktestingPage() {
  const [symbol, setSymbol] = useState("NSE:RELIANCE");
  const [fastEma, setFastEma] = useState(9);
  const [slowEma, setSlowEma] = useState(21);
  const [stopLossPct, setStopLossPct] = useState(4);
  const [targetPct, setTargetPct] = useState(8);
  const [adjustHistoricalBars, setAdjustHistoricalBars] = useState(false);

  const [actions, setActions] = useState<CorporateActionInput[]>([]);
  const [exDate, setExDate] = useState("2026-09-15");
  const [actionType, setActionType] = useState<CorporateActionInput["type"]>("bonus");
  const [ratioNum, setRatioNum] = useState(1);
  const [ratioDen, setRatioDen] = useState(1);
  const [issuePrice, setIssuePrice] = useState(100);
  const [subscribe, setSubscribe] = useState(true);
  const [dividendAmt, setDividendAmt] = useState(10);
  const [priceFactor, setPriceFactor] = useState(0.85);

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<BacktestResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("fast_ema")) setFastEma(Number(qs.get("fast_ema")));
    if (qs.get("slow_ema")) setSlowEma(Number(qs.get("slow_ema")));
    if (qs.get("stop_loss_pct")) setStopLossPct(Number(qs.get("stop_loss_pct")));
    if (qs.get("target_pct")) setTargetPct(Number(qs.get("target_pct")));
  }, []);

  function addCorporateAction() {
    if (!exDate) return;
    let entry: CorporateActionInput = { ex_date: exDate, type: actionType };
    if (actionType === "bonus") {
      entry = { ...entry, bonus_shares: ratioNum, existing_shares: ratioDen };
    } else if (actionType === "split" || actionType === "reverse_split") {
      entry = { ...entry, new_shares: ratioNum, old_shares: ratioDen };
    } else if (actionType === "rights_issue") {
      entry = { ...entry, rights_shares: ratioNum, existing_shares: ratioDen, issue_price: issuePrice, subscribe };
    } else if (actionType === "dividend" || actionType === "special_dividend") {
      entry = { ...entry, dividend: dividendAmt, adjust_price: actionType === "special_dividend" };
    } else if (actionType === "demerger") {
      entry = { ...entry, price_factor: priceFactor };
    } else if (actionType === "merger") {
      entry = { ...entry, swap_ratio: ratioNum / Math.max(0.01, ratioDen) };
    }
    setActions((prev) => [...prev, entry]);
  }

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<BacktestResponse>("/backtesting/run", {
        method: "POST",
        body: JSON.stringify({
          canonical_symbol: symbol,
          adjust_historical_bars: adjustHistoricalBars,
          corporate_actions: actions,
          strategy_config: { fast_ema: fastEma, slow_ema: slowEma, stop_loss_pct: stopLossPct, target_pct: targetPct },
        }),
      });
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Backtest failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Strategy Backtesting"
        subtitle="Look-ahead-free simulation with Bonus, Split, Rights Issue, Dividend, Demerger, Indian STT/brokerage & slippage"
      />
      <StrategyForm
        symbol={symbol}
        fastEma={fastEma}
        slowEma={slowEma}
        stopLossPct={stopLossPct}
        targetPct={targetPct}
        onChange={(f, v) => {
          if (f === "symbol") setSymbol(String(v).toUpperCase());
          if (f === "fastEma") setFastEma(Number(v));
          if (f === "slowEma") setSlowEma(Number(v));
          if (f === "stopLossPct") setStopLossPct(Number(v));
          if (f === "targetPct") setTargetPct(Number(v));
        }}
        onRun={run}
        loading={loading}
      />

      <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Corporate Actions Adjustment</h3>
            <p className="text-slate-400">
              Add Bonus, Stock Split, Reverse Split, Rights Issue (TERP), Dividend, Demerger, or Merger events
            </p>
          </div>
          <label className="flex items-center gap-2 text-slate-300">
            <input
              type="checkbox"
              checked={adjustHistoricalBars}
              onChange={(e) => setAdjustHistoricalBars(e.target.checked)}
            />
            Backward-adjust historical OHLCV bars
          </label>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-slate-400">Ex-Date</label>
            <input
              type="date"
              value={exDate}
              onChange={(e) => setExDate(e.target.value)}
              className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-400">Action Type</label>
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value as CorporateActionInput["type"])}
              className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            >
              <option value="bonus">Bonus Issue</option>
              <option value="split">Stock Split</option>
              <option value="reverse_split">Reverse Split / Consolidation</option>
              <option value="rights_issue">Rights Issue</option>
              <option value="dividend">Cash Dividend</option>
              <option value="special_dividend">Special Dividend</option>
              <option value="demerger">Demerger / Spin-off</option>
              <option value="merger">Merger Swap</option>
            </select>
          </div>

          {["bonus", "split", "reverse_split", "rights_issue", "merger"].includes(actionType) && (
            <>
              <div>
                <label className="mb-1 block text-slate-400">
                  {actionType === "bonus" ? "Bonus" : actionType === "rights_issue" ? "Rights" : "New"}
                </label>
                <input
                  type="number"
                  min={1}
                  value={ratioNum}
                  onChange={(e) => setRatioNum(Number(e.target.value))}
                  className="w-20 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">For Held</label>
                <input
                  type="number"
                  min={1}
                  value={ratioDen}
                  onChange={(e) => setRatioDen(Number(e.target.value))}
                  className="w-20 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                />
              </div>
            </>
          )}

          {actionType === "rights_issue" && (
            <>
              <div>
                <label className="mb-1 block text-slate-400">Issue Price (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={issuePrice}
                  onChange={(e) => setIssuePrice(Number(e.target.value))}
                  className="w-24 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                />
              </div>
              <label className="flex items-center gap-1.5 pb-1.5 text-slate-300">
                <input type="checkbox" checked={subscribe} onChange={(e) => setSubscribe(e.target.checked)} />
                Subscribe
              </label>
            </>
          )}

          {(actionType === "dividend" || actionType === "special_dividend") && (
            <div>
              <label className="mb-1 block text-slate-400">Amount / Share (₹)</label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={dividendAmt}
                onChange={(e) => setDividendAmt(Number(e.target.value))}
                className="w-28 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
              />
            </div>
          )}

          {actionType === "demerger" && (
            <div>
              <label className="mb-1 block text-slate-400">Parent Value Factor</label>
              <input
                type="number"
                min={0.05}
                max={0.99}
                step={0.05}
                value={priceFactor}
                onChange={(e) => setPriceFactor(Number(e.target.value))}
                className="w-24 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
              />
            </div>
          )}

          <button
            type="button"
            onClick={addCorporateAction}
            className="rounded-lg bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-500"
          >
            + Add Event
          </button>
        </div>

        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {actions.map((a, idx) => (
              <span
                key={`${a.ex_date}-${a.type}-${idx}`}
                className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-[11px] text-slate-200"
              >
                <span className="font-mono text-indigo-300">{a.ex_date}</span>
                <span className="capitalize">{a.type.replace(/_/g, " ")}</span>
                <button
                  type="button"
                  onClick={() => setActions((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-rose-400 hover:text-rose-300"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {error && <div className="text-xs text-rose-400">{error}</div>}
      {data && (
        <>
          <BacktestResultsPanel data={data} />
          <PerformanceChart curve={data.equity_curve} />
        </>
      )}
    </div>
  );
}
