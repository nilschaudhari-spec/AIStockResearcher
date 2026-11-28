"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

export default function WatchlistsPage() {
  const [watchlists, setWatchlists] = useState<Array<{ id: string; name: string; symbols: string[] }>>([]);
  useEffect(() => {
    apiRequest<Array<{ id: string; name: string; symbols: string[] }>>("/watchlists")
      .then(setWatchlists)
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader title="Watchlists" subtitle="Track NSE, BSE, and MCX focus lists" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {watchlists.map((w) => (
          <div key={w.id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
            <div className="font-semibold text-white">{w.name}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {w.symbols.map((s) => (
                <span key={s} className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">{s}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
