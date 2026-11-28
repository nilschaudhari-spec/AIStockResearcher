import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AgentStatusGrid } from "@/components/agents/agent_status";
import { BacktestResultsPanel } from "@/components/backtesting/backtest_results";
import { CandlestickChart } from "@/components/charts/candlestick_chart";
import { DataStatusBadge } from "@/components/common/data_status";
import { ResearchScoreCard } from "@/components/research/research_score";
import { ScannerTable } from "@/components/scanner/scanner_table";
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

  it("renders CandlestickChart, ScannerTable, BacktestResultsPanel, and AgentStatusGrid", () => {
    render(
      <div>
        <CandlestickChart
          candles={[
            { timestamp: "2026-11-01T00:00:00Z", open: 100, high: 105, low: 98, close: 103, volume: 1000 },
            { timestamp: "2026-11-02T00:00:00Z", open: 103, high: 108, low: 101, close: 107, volume: 1200 },
          ]}
        />
        <ScannerTable
          results={[
            {
              instrument_id: "1",
              canonical_symbol: "NSE:RELIANCE",
              symbol: "RELIANCE",
              name: "Reliance",
              exchange: "NSE",
              instrument_type: "EQ",
              sector: "Energy",
              price: 2550,
              change_pct: 1.4,
              volume: 1000000,
              relative_volume: 1.6,
              trend: "bullish",
              technical_score: 76,
              pattern: "Resistance Breakout",
              market_regime: "trending",
              research_score: 79,
              risk_score: 28,
              trigger: "Resistance Breakout",
              evidence: ["Above EMA20"],
              timestamp: "2026-11-28T00:00:00Z",
            },
          ]}
        />
        <BacktestResultsPanel
          data={{
            id: "bt1",
            canonical_symbol: "NSE:RELIANCE",
            timeframe: "1D",
            initial_capital: 1000000,
            final_equity: 1120000,
            metrics: {
              total_return_pct: 12.0,
              cagr_pct: 24.0,
              win_rate_pct: 60.0,
              profit_factor: 2.1,
              expectancy: 1500,
              avg_win: 4000,
              avg_loss: -1800,
              max_drawdown_pct: 4.5,
              sharpe_ratio: 1.85,
              sortino_ratio: 2.3,
              exposure_pct: 45,
              total_trades: 10,
            },
            trades: [],
            equity_curve: [],
          }}
        />
        <AgentStatusGrid agents={[{ name: "supervisor_agent", class: "SupervisorAgent" }]} />
      </div>
    );
    expect(screen.getByText(/OHLC Candlestick Chart \(2 bars\)/)).toBeInTheDocument();
    expect(screen.getByText("NSE:RELIANCE")).toBeInTheDocument();
    expect(screen.getByText("1.85")).toBeInTheDocument();
    expect(screen.getByText("supervisor_agent")).toBeInTheDocument();
  });
});
