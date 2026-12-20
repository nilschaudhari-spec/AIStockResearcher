"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

interface StrategyItem {
  id: string;
  name: string;
  category: string;
  description?: string;
  best_regime?: string;
  parameters: Record<string, unknown>;
  rules?: Record<string, unknown>;
}

const FALLBACK_PRESETS: StrategyItem[] = [
  {
    id: "preset-ema-trend-swing",
    name: "Nifty EMA 9/21 Trend Crossover",
    category: "swing",
    description: "Buys when short-term trend (9 EMA) rises above medium-term trend (21 EMA) with healthy momentum.",
    best_regime: "trending_bullish",
    parameters: { fast_ema: 9, slow_ema: 21, rsi_entry_min: 50, stop_loss_pct: 3.5, target_pct: 7.5 },
  },
  {
    id: "preset-golden-cross-positional",
    name: "Golden Cross Positional (50/200 EMA)",
    category: "positional",
    description: "Classic long-term trend-following strategy capturing multi-month rallies.",
    best_regime: "trending_bullish",
    parameters: { fast_ema: 50, slow_ema: 200, rsi_entry_min: 45, stop_loss_pct: 6.0, target_pct: 18.0 },
  },
  {
    id: "preset-rsi-mean-reversion",
    name: "RSI Momentum Pullback Swing",
    category: "swing",
    description: "Buys mild pullbacks in strong stocks targeting a clean 2:1 reward-to-risk rebound.",
    best_regime: "sideways_consolidation",
    parameters: { fast_ema: 12, slow_ema: 26, rsi_entry_min: 40, rsi_exit_max: 72, stop_loss_pct: 3.0, target_pct: 6.0 },
  },
  {
    id: "preset-intraday-fast-momentum",
    name: "Fast Intraday Momentum (5/13 EMA)",
    category: "intraday",
    description: "Responsive intraday setup for high-volume NSE/BSE stocks with tight stop-loss.",
    best_regime: "high_volatility",
    parameters: { fast_ema: 5, slow_ema: 13, rsi_entry_min: 55, stop_loss_pct: 1.5, target_pct: 3.5 },
  },
];

function backtestHref(params: Record<string, unknown>): string {
  const qs = new URLSearchParams();
  if (params.fast_ema != null) qs.set("fast_ema", String(params.fast_ema));
  if (params.slow_ema != null) qs.set("slow_ema", String(params.slow_ema));
  if (params.stop_loss_pct != null) qs.set("stop_loss_pct", String(params.stop_loss_pct));
  if (params.target_pct != null) qs.set("target_pct", String(params.target_pct));
  return `/backtesting?${qs.toString()}`;
}

export default function StrategiesPage() {
  const [presets, setPresets] = useState<StrategyItem[]>(FALLBACK_PRESETS);
  const [strategies, setStrategies] = useState<StrategyItem[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("swing");
  const [fastEma, setFastEma] = useState(9);
  const [slowEma, setSlowEma] = useState(21);
  const [rsiEntryMin, setRsiEntryMin] = useState(50);
  const [stopLossPct, setStopLossPct] = useState(4);
  const [targetPct, setTargetPct] = useState(8);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function load() {
    apiRequest<StrategyItem[]>("/strategies/presets")
      .then((res) => {
        if (Array.isArray(res) && res.length > 0) setPresets(res);
      })
      .catch(() => {});
    apiRequest<StrategyItem[]>("/strategies")
      .then(setStrategies)
      .catch(() => {});
  }
  useEffect(load, []);

  async function saveStrategyPayload(payload: {
    name: string;
    description: string;
    category: string;
    parameters: Record<string, unknown>;
    rules?: Record<string, unknown>;
  }) {
    setErr(null);
    setMsg(null);
    try {
      await apiRequest("/strategies", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setMsg(`Saved "${payload.name}" to My Strategies.`);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save strategy (sign in at /login first).");
    }
  }

  async function createCustomStrategy(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await saveStrategyPayload({
      name: name.trim(),
      description: description.trim(),
      category,
      parameters: {
        fast_ema: fastEma,
        slow_ema: slowEma,
        rsi_entry_min: rsiEntryMin,
        stop_loss_pct: stopLossPct,
        target_pct: targetPct,
      },
      rules: {
        entry: `${fastEma} EMA > ${slowEma} EMA and RSI >= ${rsiEntryMin}`,
        exit: `Stop Loss ${stopLossPct}% or Target ${targetPct}%`,
      },
    });
    setName("");
    setDescription("");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trading & Research Strategies"
        subtitle="Browse predefined Indian market strategies or create and save your own custom rules"
      />

      {msg && (
        <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/40 px-4 py-2 text-xs text-emerald-200">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-rose-800/60 bg-rose-950/40 px-4 py-2 text-xs text-rose-200">
          {err}
        </div>
      )}

      <form
        onSubmit={createCustomStrategy}
        className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs"
      >
        <div>
          <h3 className="text-sm font-semibold text-white">Create Custom Strategy</h3>
          <p className="text-slate-400">Define your own EMA, RSI, Stop-Loss, and Target rules</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1">
            <span className="block text-slate-400">Strategy Name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. My Nifty Swing Plan"
              className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-slate-400">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
            >
              <option value="swing">Swing (Days–Weeks)</option>
              <option value="intraday">Intraday (Same Day)</option>
              <option value="positional">Positional (Weeks–Months)</option>
            </select>
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="block text-slate-400">Description / Notes</span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short plain-English note on when to use this strategy"
              className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <label className="space-y-1">
            <span className="block text-slate-400">Fast EMA Period</span>
            <input
              type="number"
              min={2}
              value={fastEma}
              onChange={(e) => setFastEma(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-slate-400">Slow EMA Period</span>
            <input
              type="number"
              min={3}
              value={slowEma}
              onChange={(e) => setSlowEma(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-slate-400">Min RSI Entry</span>
            <input
              type="number"
              min={10}
              max={90}
              value={rsiEntryMin}
              onChange={(e) => setRsiEntryMin(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-slate-400">Stop Loss %</span>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={stopLossPct}
              onChange={(e) => setStopLossPct(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-slate-400">Target %</span>
            <input
              type="number"
              min={1}
              step={0.5}
              value={targetPct}
              onChange={(e) => setTargetPct(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            />
          </label>
          <div className="flex items-end">
            <button className="w-full rounded-lg bg-blue-600 py-2 font-semibold text-white hover:bg-blue-500">
              Save Strategy
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-white">Predefined Strategy Library ({presets.length})</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {presets.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{p.name}</span>
                  <div className="flex gap-1.5">
                    <span className="rounded bg-indigo-950/70 px-2 py-0.5 capitalize text-indigo-300">{p.category}</span>
                    {p.best_regime && (
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] capitalize text-slate-300">
                        {p.best_regime.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                </div>
                {p.description && <p className="mt-1.5 text-slate-300">{p.description}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(p.parameters).map(([k, v]) => (
                    <span key={k} className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      {k.replace(/_/g, " ")}: {String(v)}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    saveStrategyPayload({
                      name: p.name,
                      description: p.description || "",
                      category: p.category,
                      parameters: p.parameters,
                      rules: p.rules,
                    })
                  }
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-700"
                >
                  Save to My Strategies
                </button>
                <Link
                  href={backtestHref(p.parameters)}
                  className="rounded-lg bg-emerald-600/90 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                >
                  Test in Backtesting
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-white">My Saved Strategies ({strategies.length})</h3>
        {strategies.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-4 text-xs text-slate-400">
            No custom strategies saved yet. Use the form above or click &quot;Save to My Strategies&quot; on any preset.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {strategies.map((s) => (
              <div key={String(s.id)} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{String(s.name)}</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 capitalize text-slate-300">{String(s.category)}</span>
                </div>
                {s.description && <p className="mt-1 text-slate-400">{String(s.description)}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {typeof s.parameters === "object" && s.parameters !== null
                    ? Object.entries(s.parameters).map(([k, v]) => (
                        <span key={k} className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                          {k.replace(/_/g, " ")}: {String(v)}
                        </span>
                      ))
                    : null}
                </div>
                <div className="mt-3">
                  <Link
                    href={backtestHref((s.parameters as Record<string, unknown>) || {})}
                    className="inline-block rounded-lg bg-blue-600/90 px-3 py-1 font-semibold text-white hover:bg-blue-500"
                  >
                    Run Backtest
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
