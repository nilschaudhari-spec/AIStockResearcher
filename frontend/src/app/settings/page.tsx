"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page_header";
import { StructuredDataCard } from "@/components/common/structured_data_card";
import { apiRequest } from "@/services/api_client";

export default function SettingsPage() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    apiRequest<Record<string, unknown>>("/settings").then(setData).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader title="Platform Settings" subtitle="Safety guardrails, AI provider configuration status, and preferences" />
      {data && <StructuredDataCard title="Runtime & Provider Configuration" data={data} />}
    </div>
  );
}
