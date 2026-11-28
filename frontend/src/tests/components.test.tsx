import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CandlestickChart } from "@/components/charts/candlestick_chart";
import { DataStatusBadge } from "@/components/common/data_status";
import { ResearchScoreCard } from "@/components/research/research_score";
import { formatINR, formatPct } from "@/utils/formatters";

describe("Frontend core components & formatters", () => {
  it("formats INR currency and percentage cleanly", () => {
    expect(formatINR(2500)).toContain("2,500");
    expect(formatPct(1.234)).toBe("+1.23%");
  });

  it("renders ResearchScoreCard and DataStatusBadge honestly", () => {
    render(
      <div>
        <ResearchScoreCard researchScore={74.5} riskScore={31.2} />
        <DataStatusBadge
          freshness={{
            provider: "local_historical_store",
            timestamp: "2026-11-28T09:15:00Z",
            is_delayed: true,
            delay_seconds: 900,
            quality_score: 100,
            status: "delayed",
            last_successful_update: "2026-11-28T09:15:00Z",
          }}
        />
      </div>
    );
    expect(screen.getByText("74.5 / 100")).toBeInTheDocument();
    expect(screen.getByText(/Delayed\/Historical/)).toBeInTheDocument();
  });

  it("renders CandlestickChart with bars", () => {
    render(
      <CandlestickChart
        candles={[
          { timestamp: "2026-11-01T00:00:00Z", open: 100, high: 105, low: 98, close: 103, volume: 1000 },
          { timestamp: "2026-11-02T00:00:00Z", open: 103, high: 108, low: 101, close: 107, volume: 1200 },
        ]}
      />
    );
    expect(screen.getByText(/OHLC Candlestick Chart \(2 bars\)/)).toBeInTheDocument();
  });
});
