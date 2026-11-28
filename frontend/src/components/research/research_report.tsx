import { FundamentalAnalysisPanel } from "@/components/research/fundamental_analysis";
import { NewsAnalysisPanel } from "@/components/research/news_analysis";
import { ResearchScoreCard } from "@/components/research/research_score";
import { RiskAnalysisPanel } from "@/components/research/risk_analysis";
import { TechnicalAnalysisPanel } from "@/components/research/technical_analysis";

export function ResearchReportView({ report }: { report: Record<string, unknown> }) {
  return (
    <div className="space-y-4">
      <ResearchScoreCard
        researchScore={Number(report["31_research_score"] ?? 50)}
        riskScore={Number(report["32_risk_score"] ?? 50)}
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-emerald-800/40 bg-emerald-950/20 p-4 text-xs">
          <div className="font-semibold text-emerald-300">Bullish Case</div>
          <p className="mt-1 text-slate-200">{String(report["21_bullish_case"] ?? "")}</p>
        </div>
        <div className="rounded-xl border border-rose-800/40 bg-rose-950/20 p-4 text-xs">
          <div className="font-semibold text-rose-300">Bearish Case</div>
          <p className="mt-1 text-slate-200">{String(report["22_bearish_case"] ?? "")}</p>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 text-xs">
          <div className="font-semibold text-slate-300">Neutral Case</div>
          <p className="mt-1 text-slate-200">{String(report["23_neutral_case"] ?? "")}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TechnicalAnalysisPanel data={(report["6_technical_analysis"] as Record<string, unknown>) || {}} />
        <RiskAnalysisPanel data={(report["19_risk"] as Record<string, unknown>) || {}} />
        <FundamentalAnalysisPanel data={(report["14_fundamentals"] as Record<string, unknown>) || {}} />
        <NewsAnalysisPanel data={(report["15_news"] as Record<string, unknown>) || {}} />
      </div>
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
        <div className="font-semibold text-white">Supporting Evidence, Contradictions & Limitations</div>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-300">
          {((report["29_supporting_evidence"] as string[]) || []).slice(0, 6).map((e, i) => (
            <li key={i}>{e}</li>
          ))}
          {((report["33_limitations"] as string[]) || []).map((l, i) => (
            <li key={`lim-${i}`} className="text-amber-300">
              {l}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
