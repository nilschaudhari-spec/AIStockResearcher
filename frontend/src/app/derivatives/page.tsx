"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

export default function DerivativesPage() {
  const [spot, setSpot] = useState(24500);
  const [strike, setStrike] = useState(24500);
  const [optionType, setOptionType] = useState("CE");
  const [greeks, setGreeks] = useState<Record<string, unknown> | null>(null);

  async function calculate() {
    const res = await apiRequest<Record<string, unknown>>("/risk/derivatives/greeks", {
      method: "POST",
      body: JSON.stringify({ spot, strike, days_to_expiry: 14, iv: 0.16, option_type: optionType }),
    });
    setGreeks(res);
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Derivatives & Options Greeks" subtitle="NSE/MCX option pricing, Greeks, IV & OI analytics" />
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
        <input type="number" value={spot} onChange={(e) => setSpot(Number(e.target.value))} className="w-32 rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white" />
        <input type="number" value={strike} onChange={(e) => setStrike(Number(e.target.value))} className="w-32 rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white" />
        <select value={optionType} onChange={(e) => setOptionType(e.target.value)} className="rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white">
          <option value="CE">Call (CE)</option>
          <option value="PE">Put (PE)</option>
        </select>
        <button onClick={calculate} className="rounded bg-blue-600 px-4 py-1.5 font-semibold text-white">Compute Greeks</button>
      </div>
      {greeks && (
        <pre className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-200">
          {JSON.stringify(greeks, null, 2)}
        </pre>
      )}
    </div>
  );
}
