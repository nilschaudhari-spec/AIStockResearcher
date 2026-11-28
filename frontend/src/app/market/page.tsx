"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page_header";
import { DataStatusBadge } from "@/components/common/data_status";
import { fetchInstruments } from "@/services/market_service";
import { apiRequest } from "@/services/api_client";
import { Instrument } from "@/types/market";

export default function MarketPage() {
  const [exchange, setExchange] = useState("");
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [providers, setProviders] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    fetchInstruments(exchange || undefined).then(setInstruments).catch(() => {});
    apiRequest<Array<Record<string, unknown>>>("/market-data/providers/health")
      .then(setProviders)
      .catch(() => {});
  }, [exchange]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Market & Instrument Master"
        subtitle="NSE, BSE, and MCX universe with provider health and freshness transparency"
        actions={<DataStatusBadge />}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {providers.map((p) => (
          <div key={String(p.name)} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
            <div className="font-semibold text-white">{String(p.name)}</div>
            <div className="mt-1 text-amber-300">Status: {String(p.status)}</div>
            <div className="mt-1 text-slate-400">{String(p.message)}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 text-xs">
        {["", "NSE", "BSE", "MCX"].map((ex) => (
          <button
            key={ex || "ALL"}
            onClick={() => setExchange(ex)}
            className={`rounded-lg px-3 py-1.5 ${
              exchange === ex ? "bg-blue-600 text-white" : "bg-slate-900 text-slate-300 border border-slate-800"
            }`}
          >
            {ex || "All Exchanges"}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400">
            <tr>
              <th className="px-4 py-3">Canonical</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Exchange</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Sector</th>
              <th className="px-4 py-3">Lot Size</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {instruments.map((inst) => (
              <tr key={inst.id}>
                <td className="px-4 py-2.5 font-semibold text-white">{inst.canonical_symbol}</td>
                <td className="px-4 py-2.5 text-slate-300">{inst.name}</td>
                <td className="px-4 py-2.5">{inst.exchange}</td>
                <td className="px-4 py-2.5">{inst.instrument_type}</td>
                <td className="px-4 py-2.5">{inst.sector}</td>
                <td className="px-4 py-2.5">{inst.lot_size}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
