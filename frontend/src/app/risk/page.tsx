"use client";

import { useState } from "react";
import { InstrumentAutocomplete } from "@/components/common/instrument_autocomplete";
import { PlainEnglishGuide } from "@/components/common/plain_english_guide";
import { PageHeader } from "@/components/layout/page_header";
import { RiskAnalysisPanel } from "@/components/research/risk_analysis";
import { apiRequest } from "@/services/api_client";

export default function RiskPage() {
  const [symbol, setSymbol] = useState("NSE:RELIANCE");
  const [entry, setEntry] = useState(2500);
  const [stop, setStop] = useState(2425);
  const [target, setTarget] = useState(2700);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  async function evaluate() {
    const res = await apiRequest<Record<string, unknown>>("/risk/evaluate-trade", {
      method: "POST",
      body: JSON.stringify({ canonical_symbol: symbol, entry_price: entry, stop_loss: stop, target_price: target }),
    });
    setResult(res);
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Independent Risk Engine" subtitle="Position sizing, R:R checks, liquidity & risk limit enforcement" />
      <PlainEnglishGuide
        title="What is Risk Management?"
        analogy="Think of Risk Management like a car seatbelt or a monthly household budget. Before spending money on a stock, it answers: 'If this trade goes wrong, how much money could I lose, and how many shares can I safely buy without hurting my savings?'"
        points={[
          { label: "Stop Loss", meaning: "Your emergency exit price so a small mistake never becomes a huge loss." },
          { label: "Target Price", meaning: "The planned price where you consider taking profit if the stock moves up." },
          { label: "Risk : Reward (R:R)", meaning: "If you risk ₹1 to try making ₹2, your ratio is 1:2 (much healthier than risking ₹2 to make ₹1)." },
          { label: "Position Size", meaning: "Exact number of shares to buy so one wrong move stays within your safety limit." },
        ]}
      />
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
        <div className="space-y-1">
          <label className="block text-slate-400">Instrument Symbol</label>
          <InstrumentAutocomplete value={symbol} onChange={setSymbol} className="w-52" placeholder="Search symbol..." />
        </div>
        <label className="space-y-1">
          <span className="block text-slate-400">Entry Price (₹)</span>
          <input type="number" value={entry} onChange={(e) => setEntry(Number(e.target.value))} className="w-28 rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white" />
        </label>
        <label className="space-y-1">
          <span className="block text-slate-400">Stop Loss (₹)</span>
          <input type="number" value={stop} onChange={(e) => setStop(Number(e.target.value))} className="w-28 rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white" />
        </label>
        <label className="space-y-1">
          <span className="block text-slate-400">Target Price (₹)</span>
          <input type="number" value={target} onChange={(e) => setTarget(Number(e.target.value))} className="w-28 rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white" />
        </label>
        <button onClick={evaluate} className="rounded bg-blue-600 px-4 py-1.5 font-semibold text-white">Evaluate Risk</button>
      </div>
      {result && <RiskAnalysisPanel data={result} />}
    </div>
  );
}
