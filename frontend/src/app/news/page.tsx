"use client";

import { useEffect, useState } from "react";
import { InstrumentAutocomplete } from "@/components/common/instrument_autocomplete";
import { PlainEnglishGuide } from "@/components/common/plain_english_guide";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

interface StockImpactItem {
  symbol: string;
  stock_name: string;
  sector: string;
  expected_direction: string;
  impact_strength: string;
  impact_score_pct: number;
  simple_reason: string;
  what_to_watch: string;
  time_horizon: string;
}

interface NewsImpactDetails {
  event_label: string;
  direction: string;
  sentiment: string;
  impact_level: string;
  impact_score_pct: number;
  simple_summary: string;
  stock_impacts: StockImpactItem[];
  sector_ripple: string;
  risk_reminder: string;
}

interface NewsArticleItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  published_at: string;
  event_type: string;
  sentiment_label: string;
  sentiment_score: number;
  credibility_score: number;
  impact_score: number;
  symbols: string[];
  sectors: string[];
  impact_details?: NewsImpactDetails | null;
}

function sentimentBadge(label: string): string {
  if (label === "positive") return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  if (label === "negative") return "border-rose-500/40 bg-rose-500/15 text-rose-300";
  return "border-slate-600 bg-slate-800 text-slate-300";
}

function impactBadge(level: string): string {
  if (level.toLowerCase().includes("high")) return "border-amber-500/40 bg-amber-500/15 text-amber-300";
  if (level.toLowerCase().includes("medium")) return "border-sky-500/40 bg-sky-500/15 text-sky-300";
  return "border-slate-600 bg-slate-800 text-slate-300";
}

export default function NewsPage() {
  const [articles, setArticles] = useState<NewsArticleItem[]>([]);
  const [symbol, setSymbol] = useState("");
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("Economic Times");
  const [summary, setSummary] = useState("");
  const [providerConfigured, setProviderConfigured] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function load() {
    const q = symbol ? `?symbol=${encodeURIComponent(symbol)}` : "";
    apiRequest<{ articles: NewsArticleItem[]; provider_status?: { configured?: boolean } }>(`/news${q}`)
      .then((res) => {
        setArticles(res.articles || []);
        setProviderConfigured(Boolean(res.provider_status?.configured));
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load news"));
  }
  useEffect(load, [symbol]);

  async function ingest(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest("/news/ingest", {
        method: "POST",
        body: JSON.stringify({ items: [{ title, summary, source }] }),
      });
      setTitle("");
      setSummary("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ingest news");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="News Intelligence & Plain-English Stock Impact"
        subtitle="Understand in simple everyday language how each headline can affect specific NSE, BSE & MCX stocks"
      />

      <PlainEnglishGuide
        title="How to read Stock News Impact (Simple Guide)"
        analogy="Think of news like weather reports for a company. Good news (higher profit, big order, approval) is like sunshine — buyers feel safer stepping in. Bad news (fines, weak sales, rising debt) is like storm clouds — investors turn cautious."
        points={[
          { label: "Tone (Positive / Negative / Neutral)", meaning: "Shows whether the news headline sounds encouraging, risky, or just informational." },
          { label: "Impact Level (High / Medium / Low)", meaning: "Measures how strongly this type of event (earnings, SEBI/RBI rules, dividends) usually moves a stock." },
          { label: "Stock-by-Stock Breakdown", meaning: "Explains the effect on each exact stock in simple words, what to check next, and the typical time frame." },
          { label: "Price Confirmation", meaning: "News can sometimes already be reflected in the price — always confirm with the chart and stop-loss." },
        ]}
      />

      {providerConfigured === false && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-950/25 px-4 py-2.5 text-xs text-amber-200">
          External live News API key is currently unconfigured. You can paste any headline below to get an instant
          entity-mapped, plain-English impact breakdown on the affected stocks.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form
        onSubmit={ingest}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs"
      >
        <label className="min-w-[220px] flex-1 space-y-1">
          <span className="block text-slate-400">News Headline</span>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. TCS Q4 profit beats estimates with strong margin expansion"
            className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
          />
        </label>
        <label className="w-64 space-y-1">
          <span className="block text-slate-400">Short Summary</span>
          <input
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Key detail from article"
            className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
          />
        </label>
        <label className="w-40 space-y-1">
          <span className="block text-slate-400">Source / Publication</span>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Source"
            className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
          />
        </label>
        <button
          disabled={submitting}
          className="rounded bg-blue-600 px-4 py-1.5 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          {submitting ? "Analyzing..." : "Ingest & Explain Impact"}
        </button>
      </form>

      <div className="w-72 space-y-1 text-xs">
        <label className="block text-slate-400">Filter by Instrument</label>
        <InstrumentAutocomplete
          value={symbol}
          onChange={setSymbol}
          placeholder="Filter by symbol (e.g. NSE:RELIANCE)"
        />
      </div>

      <div className="space-y-4">
        {articles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center text-xs text-slate-400">
            No news articles match your filter yet. Add a headline above to see detailed plain-English stock impact analysis.
          </div>
        ) : (
          articles.map((a) => {
            const det = a.impact_details;
            return (
              <div
                key={a.id}
                className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{a.title}</h3>
                    {a.summary && <p className="mt-1 text-slate-400">{a.summary}</p>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${sentimentBadge(a.sentiment_label)}`}
                    >
                      {det?.direction || a.sentiment_label}
                    </span>
                    {det?.impact_level && (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${impactBadge(det.impact_level)}`}
                      >
                        {det.impact_level} ({det.impact_score_pct}%)
                      </span>
                    )}
                  </div>
                </div>

                {det && (
                  <div className="space-y-3 rounded-lg border border-slate-800/80 bg-slate-950/60 p-3.5">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-400">
                        What This Means in Simple Language
                      </div>
                      <p className="mt-1 leading-relaxed text-slate-200">{det.simple_summary}</p>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {det.stock_impacts.map((si) => (
                        <div
                          key={`${a.id}-${si.symbol}`}
                          className="rounded-lg border border-slate-800 bg-slate-900/80 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-bold text-white">{si.stock_name}</span>
                              <span className="ml-2 text-[11px] text-slate-400">
                                {si.symbol} · {si.sector}
                              </span>
                            </div>
                            <span
                              className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${impactBadge(si.impact_strength)}`}
                            >
                              {si.impact_strength}
                            </span>
                          </div>
                          <p className="mt-2 leading-relaxed text-slate-200">{si.simple_reason}</p>
                          <div className="mt-2 space-y-1 border-t border-slate-800/80 pt-2 text-[11px]">
                            <div className="text-slate-300">
                              <span className="font-semibold text-amber-300">What to watch: </span>
                              {si.what_to_watch}
                            </div>
                            <div className="text-slate-400">
                              <span className="font-semibold text-sky-300">Typical time frame: </span>
                              {si.time_horizon}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                      <div>
                        <span className="font-semibold text-slate-300">Sector ripple effect: </span>
                        {det.sector_ripple}
                      </div>
                      <div className="italic text-slate-400">{det.risk_reminder}</div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <span>Source: {a.source}</span>
                  <span>· Event: {det?.event_label || a.event_type}</span>
                  <span>· Impact Score: {a.impact_score}</span>
                  <span>· Credibility: {Math.round(a.credibility_score * 100)}%</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
