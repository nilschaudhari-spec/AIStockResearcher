export function TechnicalAnalysisPanel({ data }: { data: Record<string, unknown> }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
      <h3 className="mb-2 text-sm font-semibold text-white">Technical Analysis</h3>
      <pre className="max-h-60 overflow-auto text-slate-300">{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}
