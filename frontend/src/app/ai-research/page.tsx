"use client";

import { useState } from "react";
import { AgentLogsPanel } from "@/components/agents/agent_logs";
import { AgentWorkflowDiagram } from "@/components/agents/agent_workflow";
import { PageHeader } from "@/components/layout/page_header";
import { ResearchReportView } from "@/components/research/research_report";
import { useResearch } from "@/hooks/use_research";

export default function AIResearchPage() {
  const [symbol, setSymbol] = useState("NSE:RELIANCE");
  const [prompt, setPrompt] = useState("Conduct full multi-agent research with risk and backtest validation");
  const { report, agentOutputs, loading, error, triggerResearch } = useResearch();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agentic AI Stock Research"
        subtitle="Supervisor + parallel specialist agents generating reproducible 34-section reports"
      />
      <AgentWorkflowDiagram />
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
        <input
          value={symbol}
          onChange={(e) => setSymbol(e.target.value.toUpperCase())}
          className="w-44 rounded border border-slate-700 bg-slate-950 px-3 py-2 text-white"
        />
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="flex-1 min-w-[240px] rounded border border-slate-700 bg-slate-950 px-3 py-2 text-white"
        />
        <button
          disabled={loading}
          onClick={() => triggerResearch(symbol, prompt)}
          className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          {loading ? "Agents Running..." : "Run AI Research"}
        </button>
      </div>
      {error && <div className="text-xs text-rose-400">{error}</div>}
      {report && <ResearchReportView report={report} />}
      {agentOutputs && <AgentLogsPanel outputs={agentOutputs} />}
    </div>
  );
}
