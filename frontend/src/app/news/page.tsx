"use client";

import { useEffect, useState } from "react";
import { InstrumentAutocomplete } from "@/components/common/instrument_autocomplete";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

export default function NewsPage() {
  const [articles, setArticles] = useState<Array<Record<string, unknown>>>([]);
  const [symbol, setSymbol] = useState("");
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("Economic Times");
  const [summary, setSummary] = useState("");

  function load() {
    const q = symbol ? `?symbol=${encodeURIComponent(symbol)}` : "";
    apiRequest<{ articles: Array<Record<string, unknown>> }>(`/news${q}`)
      .then((res) => setArticles(res.articles))
      .catch(() => {});
  }
  useEffect(load, [symbol]);

  async function ingest(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await apiRequest("/news/ingest", {
      method: "POST",
      body: JSON.stringify({ items: [{ title, summary, source }] }),
    });
    setTitle("");
    setSummary("");
    load();
  }

  return (
    <div className="space-y-4">
      <PageHeader title="News Intelligence" subtitle="Entity-mapped, deduplicated Indian market & regulatory news" />
      <form onSubmit={ingest} className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
        <label className="flex-1 min-w-[200px] space-y-1">
          <span className="block text-slate-400">News Headline</span>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. TCS Q4 profit beats estimates" className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white" />
        </label>
        <label className="w-56 space-y-1">
          <span className="block text-slate-400">Short Summary</span>
          <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Key detail from article" className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white" />
        </label>
        <label className="w-36 space-y-1">
          <span className="block text-slate-400">Source / Publication</span>
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source" className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white" />
        </label>
        <button className="rounded bg-blue-600 px-4 py-1.5 font-semibold text-white">Ingest & Score</button>
      </form>
      <div className="w-72 space-y-1 text-xs">
        <label className="block text-slate-400">Filter by Instrument</label>
        <InstrumentAutocomplete
          value={symbol}
          onChange={setSymbol}
          placeholder="Filter by symbol (e.g. NSE:RELIANCE)"
        />
      </div>
      <div className="space-y-3">
        {articles.map((a, idx) => (
          <div key={idx} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
            <div className="flex justify-between">
              <span className="font-semibold text-white">{String(a.title)}</span>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">{String(a.sentiment_label)}</span>
            </div>
            <p className="mt-1 text-slate-400">{String(a.summary)}</p>
            <div className="mt-2 text-slate-500">
              {String(a.source)} · Event: {String(a.event_type)} · Impact: {String(a.impact_score)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
