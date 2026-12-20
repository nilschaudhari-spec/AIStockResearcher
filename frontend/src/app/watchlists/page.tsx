"use client";

import { useEffect, useState } from "react";
import { InstrumentAutocomplete } from "@/components/common/instrument_autocomplete";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

export default function WatchlistsPage() {
  const [watchlists, setWatchlists] = useState<Array<{ id: string; name: string; symbols: string[] }>>([]);
  const [name, setName] = useState("");
  const [symbolQuery, setSymbolQuery] = useState("");
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>(["NSE:RELIANCE", "NSE:TCS", "MCX:GOLD"]);

  function load() {
    apiRequest<Array<{ id: string; name: string; symbols: string[] }>>("/watchlists")
      .then(setWatchlists)
      .catch(() => {});
  }
  useEffect(load, []);

  function addSymbol(sym: string) {
    const clean = sym.trim().toUpperCase();
    if (!clean) return;
    setSelectedSymbols((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setSymbolQuery("");
  }

  async function createWatchlist(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || selectedSymbols.length === 0) return;
    await apiRequest("/watchlists", {
      method: "POST",
      body: JSON.stringify({ name, symbols: selectedSymbols }),
    });
    setName("");
    load();
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Watchlists" subtitle="Create and track NSE, BSE, and MCX focus lists" />
      <form onSubmit={createWatchlist} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
        <div className="flex flex-wrap items-end gap-3">
          <label className="w-48 space-y-1">
            <span className="block text-slate-400">Watchlist Name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Swing Focus List"
              className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
            />
          </label>
          <div className="min-w-[240px] flex-1 space-y-1">
            <label className="block text-slate-400">Search & Add Instrument</label>
            <InstrumentAutocomplete
              value={symbolQuery}
              onChange={setSymbolQuery}
              onSelect={(inst) => addSymbol(inst.canonical_symbol)}
              clearOnSelect
              placeholder="Type to search & add instrument..."
              className="w-full"
            />
          </div>
          <button
            type="button"
            onClick={() => addSymbol(symbolQuery)}
            className="rounded border border-slate-700 bg-slate-800 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-700"
          >
            + Add
          </button>
          <button className="rounded bg-blue-600 px-4 py-1.5 font-semibold text-white">Create Watchlist</button>
        </div>

        {selectedSymbols.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selectedSymbols.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-[11px] text-slate-200"
              >
                {s}
                <button
                  type="button"
                  onClick={() => setSelectedSymbols((prev) => prev.filter((x) => x !== s))}
                  className="text-rose-400 hover:text-rose-300"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </form>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {watchlists.map((w) => (
          <div key={w.id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
            <div className="font-semibold text-white">{w.name}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {w.symbols.map((s) => (
                <span key={s} className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                  {s}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
