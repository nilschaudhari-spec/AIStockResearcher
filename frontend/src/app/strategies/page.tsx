"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

export default function StrategiesPage() {
  const [strategies, setStrategies] = useState<Array<Record<string, unknown>>>([]);
  useEffect(() => {
    apiRequest<Array<Record<string, unknown>>>("/strategies").then(setStrategies).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader title="Research Strategies" subtitle="Saved quantitative rule sets and parameters" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {strategies.map((s) => (
          <div key={String(s.id)} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
            <div className="font-semibold text-white">{String(s.name)}</div>
            <div className="mt-1 text-slate-400">{String(s.category)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
