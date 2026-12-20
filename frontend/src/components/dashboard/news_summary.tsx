import Link from "next/link";

export function NewsSummary({ articles }: { articles: Array<Record<string, unknown>> }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Market & Regulatory News</h3>
        <Link href="/news" className="text-[11px] font-medium text-sky-400 hover:underline">
          View full impact →
        </Link>
      </div>
      {articles.length === 0 ? (
        <p className="text-xs text-slate-400">No news ingested yet.</p>
      ) : (
        <ul className="space-y-2.5 text-xs">
          {articles.slice(0, 5).map((a, idx) => {
            const det = a.impact_details as { simple_summary?: string; impact_level?: string } | undefined;
            return (
              <li key={idx} className="border-b border-slate-800/70 pb-2">
                <div className="font-medium text-slate-200">{String(a.title)}</div>
                {det?.simple_summary && (
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">{det.simple_summary}</p>
                )}
                <div className="mt-1 text-[11px] text-slate-400">
                  {String(a.source)} · {String(a.sentiment_label)}
                  {det?.impact_level ? ` · ${det.impact_level}` : ""}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
