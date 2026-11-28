"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page_header";
import { apiRequest } from "@/services/api_client";

export default function JournalPage() {
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    apiRequest<Record<string, unknown>>("/trade-journal").then(setSummary).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader title="Trade Journal & Behavioral Analytics" subtitle="Track setups, execution discipline, and emotional patterns" />
      {summary && (
        <pre className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-200 overflow-auto">
          {JSON.stringify(summary, null, 2)}
        </pre>
      )}
    </div>
  );
}
