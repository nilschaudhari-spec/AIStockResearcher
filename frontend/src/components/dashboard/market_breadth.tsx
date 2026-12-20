export interface ExchangeBreadthData {
  exchange: string;
  basket_label: string;
  advances: number;
  declines: number;
  unchanged: number;
  sampled_count: number;
  total_listed_db: number;
  ad_ratio: number;
  advance_pct: number;
}

function BreadthRow({ data }: { data: ExchangeBreadthData }) {
  const total = Math.max(1, data.advances + data.declines + data.unchanged);
  const advPct = (data.advances / total) * 100;
  const unchPct = (data.unchanged / total) * 100;
  const decPct = Math.max(0, 100 - advPct - unchPct);

  return (
    <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold text-white">{data.exchange} Breadth</span>
          <span className="ml-2 text-[11px] text-slate-400">
            {data.basket_label} ({data.sampled_count} live · {data.total_listed_db.toLocaleString("en-IN")} listed in DB)
          </span>
        </div>
        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
          A/D Ratio: {data.ad_ratio.toFixed(2)}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded bg-emerald-950/50 py-1.5">
          <div className="text-[10px] uppercase text-emerald-300/80">Advances</div>
          <div className="text-sm font-bold text-emerald-400">{data.advances}</div>
        </div>
        <div className="rounded bg-rose-950/50 py-1.5">
          <div className="text-[10px] uppercase text-rose-300/80">Declines</div>
          <div className="text-sm font-bold text-rose-400">{data.declines}</div>
        </div>
        <div className="rounded bg-slate-800/70 py-1.5">
          <div className="text-[10px] uppercase text-slate-400">Unchanged</div>
          <div className="text-sm font-bold text-slate-200">{data.unchanged}</div>
        </div>
      </div>

      <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full bg-slate-800">
        <div style={{ width: `${advPct}%` }} className="bg-emerald-500 transition-all" />
        <div style={{ width: `${unchPct}%` }} className="bg-slate-400 transition-all" />
        <div style={{ width: `${decPct}%` }} className="bg-rose-500 transition-all" />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
        <span>{advPct.toFixed(1)}% Advancing</span>
        <span>{decPct.toFixed(1)}% Declining</span>
      </div>
    </div>
  );
}

export function MarketBreadth({
  advances,
  declines,
  nse,
  bse,
}: {
  advances: number;
  declines: number;
  nse?: ExchangeBreadthData | null;
  bse?: ExchangeBreadthData | null;
}) {
  const hasDual = Boolean(nse || bse);
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Market Breadth (NSE & BSE)</h3>
        <span className="text-[11px] text-slate-400">Advancing vs Declining Stocks</span>
      </div>

      {hasDual ? (
        <div className="space-y-3">
          {nse && <BreadthRow data={nse} />}
          {bse && <BreadthRow data={bse} />}
        </div>
      ) : (
        <div>
          <div className="flex justify-between text-xs text-slate-300">
            <span className="text-emerald-400">Advances: {advances}</span>
            <span className="text-rose-400">Declines: {declines}</span>
          </div>
          <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-rose-600/60">
            <div
              style={{ width: `${Math.round((advances / Math.max(1, advances + declines)) * 100)}%` }}
              className="bg-emerald-500"
            />
          </div>
        </div>
      )}
    </div>
  );
}
