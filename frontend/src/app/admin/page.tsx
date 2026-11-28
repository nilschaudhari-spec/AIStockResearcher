"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

export default function AdminPage() {
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  function load() {
    apiRequest<Record<string, unknown>>("/admin/overview").then(setOverview).catch(() => {});
  }
  useEffect(load, []);

  async function seedData() {
    const res = await apiRequest<{ seeded_symbols: number; candles_inserted: number }>("/admin/seed-sample-market-data", {
      method: "POST",
    });
    setMsg(`Seeded ${res.seeded_symbols} symbols (${res.candles_inserted} candles inserted).`);
    load();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Admin & System Health"
        subtitle="Audit visibility, safety lock verification, and sample fixture seeding"
        actions={
          <button onClick={seedData} className="rounded bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white">
            Seed Sample Historical Data
          </button>
        }
      />
      {msg && <div className="rounded bg-emerald-950 p-2 text-xs text-emerald-200">{msg}</div>}
      {overview && (
        <pre className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-200 overflow-auto">
          {JSON.stringify(overview, null, 2)}
        </pre>
      )}
    </div>
  );
}
