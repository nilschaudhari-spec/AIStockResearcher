import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AgentStatusGrid } from "@/components/agents/agent_status";
import { BacktestResultsPanel } from "@/components/backtesting/backtest_results";
import { PerformanceChart } from "@/components/backtesting/performance_chart";
import { CandlestickChart } from "@/components/charts/candlestick_chart";
import { IndicatorChart } from "@/components/charts/indicator_chart";
import { VolumeChart } from "@/components/charts/volume_chart";
import { DataStatusBadge } from "@/components/common/data_status";
import { InstrumentAutocomplete } from "@/components/common/instrument_autocomplete";
import { StructuredDataCard } from "@/components/common/structured_data_card";
import { ResearchReportView } from "@/components/research/research_report";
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

  it("renders ResearchReportView cleanly without raw JSON <pre> blocks", () => {
    const { container } = render(
      <ResearchReportView
        report={{
          "1_instrument": "NSE:TCS",
          "2_exchange": "NSE",
          "3_data_timestamp": "2026-11-28T15:30:00Z",
          "4_data_freshness": { provider: "local_historical_store", is_delayed: true },
          "5_market_regime": { regime: "sideways_consolidation" },
          "6_technical_analysis": {
            trend: "bullish",
            momentum: "strong",
            technical_score: 68,
            summary: "Hold above support 3988.96 targeting 4198.63.",
          },
          "7_indicator_analysis": {
            rsi_14: 61.4,
            macd: 18.2,
            macd_signal: 14.5,
            adx_14: 22.8,
            supertrend: 4050.0,
            supertrend_direction: "bullish",
            sma_20: 4100.0,
            sma_50: 4020.0,
            sma_200: 3910.0,
            bb_lower: 3995.0,
            bb_upper: 4210.0,
            atr_14: 45.2,
            vwap: 4132.1,
          },
          "10_support": [3988.96, 3920.0],
          "11_resistance": [4198.63],
          "14_fundamentals": { status: "unavailable" },
          "15_news": {
            count: 0,
            avg_sentiment_score: 0,
            contradictory_news: false,
            provider_status: { provider: "configured_news_api", configured: false, status: "unconfigured" },
            articles: [],
          },
          "19_risk": {
            entry_price: 4125.0,
            stop_loss: 4055.0,
            target_price: 4265.0,
            risk_to_reward: 2.0,
            risk_score: 22.53,
            approved: true,
            event_risk: false,
            position_sizing: { quantity: 430, position_value: 1778749.83, risk_amount: 30000, per_unit_risk: 34.91 },
            atr_position_sizing: { atr_stop_loss: 4111.35 },
            liquidity: { avg_daily_turnover_inr: 7983346202.8, order_to_turnover_pct: 0.0297, liquidity_tier: "high", liquid_enough: true },
            violations: [],
          },
          "21_bullish_case": "Sustained hold above support 3988.96 targeting 4198.63.",
          "22_bearish_case": "Breakdown below 4120.09 invalidates setup.",
          "23_neutral_case": "Range-bound consolidation between 4120.09 and 4198.63.",
          "29_supporting_evidence": ["Trend bullish with strong momentum"],
          "31_research_score": 61.32,
          "32_risk_score": 22.53,
          "33_limitations": ["News feed unconfigured"],
          "34_sources": ["local_historical_store"],
        }}
      />
    );
    expect(container.querySelectorAll("pre").length).toBe(0);
    expect(screen.getByText("61.32 / 100")).toBeInTheDocument();
    expect(screen.getByText("Risk Approved")).toBeInTheDocument();
    expect(screen.getByText("Feed Unavailable")).toBeInTheDocument();
    expect(screen.getByText(/430 shares/)).toBeInTheDocument();
    expect(screen.getByText(/₹3,988.96/)).toBeInTheDocument();
  });

  it("renders StructuredDataCard recursively with nested panels and tables without <pre>", () => {
    const { container } = render(
      <StructuredDataCard
        title="Platform Summary"
        data={{
          virtual_cash: 1000000,
          live_trading_enabled: false,
          safety_locks: {
            paper_isolated: true,
            max_risk_pct: 1.5,
          },
          positions: [{ symbol: "NSE:RELIANCE", qty: 10, avg_price: 2500 }],
        }}
      />
    );
    expect(container.querySelectorAll("pre").length).toBe(0);
    expect(screen.getByText("Platform Summary")).toBeInTheDocument();
    expect(screen.getByText("₹10,00,000")).toBeInTheDocument();
    expect(screen.getByText("1.5%")).toBeInTheDocument();
    expect(screen.getByText("NSE:RELIANCE")).toBeInTheDocument();
  });

  it("renders BacktestResultsPanel corporate action ledger and cash summary", () => {
    render(
      <BacktestResultsPanel
        data={{
          id: "bt-ca",
          canonical_symbol: "NSE:RELIANCE",
          timeframe: "1D",
          initial_capital: 1000000,
          final_equity: 1012000,
          corporate_action_mode: "raw_bars_with_exdate_adjustment",
          corporate_action_events: 2,
          corporate_action_cash_summary: {
            dividends_received: 5000,
            rights_cash_outflow: 12000,
            fractional_cash_in_lieu: 450,
            demerger_cash_credit: 0,
          },
          corporate_action_log: [
            {
              ex_date: "2026-08-15",
              type: "bonus",
              description: "Bonus 1:1",
              price_factor: 0.5,
              share_multiplier: 2,
              qty_before: 100,
              qty_after: 200,
              entry_price_before: 2400,
              entry_price_after: 1200,
              cash_delta: 0,
              fractional_cash: 0,
              terp: null,
            },
            {
              ex_date: "2026-09-10",
              type: "rights_issue",
              description: "Rights 1:4 @ ₹100",
              price_factor: 0.9,
              share_multiplier: 1.25,
              qty_before: 200,
              qty_after: 250,
              entry_price_before: 1200,
              entry_price_after: 980,
              cash_delta: -5000,
              fractional_cash: 0,
              terp: 180,
            },
          ],
          metrics: {
            total_return_pct: 1.2,
            cagr_pct: 4.5,
            win_rate_pct: 66.7,
            profit_factor: 2.0,
            expectancy: 1200,
            avg_win: 3000,
            avg_loss: -1000,
            max_drawdown_pct: 2.1,
            sharpe_ratio: 1.5,
            sortino_ratio: 2.1,
            exposure_pct: 60,
            total_trades: 3,
          },
          trades: [],
          equity_curve: [],
        }}
      />
    );
    expect(screen.getByText("Corporate Action Adjustments")).toBeInTheDocument();
    expect(screen.getByText("Bonus 1:1")).toBeInTheDocument();
    expect(screen.getByText("100 → 200")).toBeInTheDocument();
    expect(screen.getByText("₹180.00")).toBeInTheDocument();
  });

  it("displays exact date and price tooltips on pointer move across charts", () => {
    const { container } = render(
      <div>
        <CandlestickChart
          candles={[
            { timestamp: "2026-11-10T00:00:00Z", open: 1300, high: 1350, low: 1290, close: 1340, volume: 10000 },
            { timestamp: "2026-11-11T00:00:00Z", open: 1340, high: 1390, low: 1330, close: 1382.6, volume: 15000 },
          ]}
        />
        <VolumeChart
          candles={[
            { timestamp: "2026-11-10T00:00:00Z", open: 1300, high: 1350, low: 1290, close: 1340, volume: 10000 },
            { timestamp: "2026-11-11T00:00:00Z", open: 1340, high: 1390, low: 1330, close: 1382.6, volume: 15000 },
          ]}
        />
        <IndicatorChart
          title="RSI (14)"
          values={[48.5, 62.3]}
          timestamps={["2026-11-10T00:00:00Z", "2026-11-11T00:00:00Z"]}
          prices={[1340, 1382.6]}
        />
        <PerformanceChart
          curve={[
            { timestamp: "2026-11-10T00:00:00Z", equity: 1000000 },
            { timestamp: "2026-11-11T00:00:00Z", equity: 1050000 },
          ]}
        />
      </div>
    );

    const svgs = container.querySelectorAll("svg");
    svgs.forEach((svg) => {
      svg.getBoundingClientRect = () =>
        ({ left: 0, top: 0, right: 400, bottom: 200, width: 400, height: 200, x: 0, y: 0, toJSON: () => {} }) as DOMRect;
      fireEvent.mouseMove(svg, { clientX: 380, clientY: 50 });
    });

    const tooltips = screen.getAllByRole("tooltip");
    expect(tooltips.length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText(/1,382\.6|1382\.60/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/11 Nov 2026/).length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText(/10,50,000/).length).toBeGreaterThanOrEqual(1);
  });

  it("filters InstrumentAutocomplete dropdown on each typed letter", () => {
    let current = "";
    const { rerender } = render(
      <InstrumentAutocomplete value={current} onChange={(val) => { current = val; }} />
    );
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByText("NSE:RELIANCE")).toBeInTheDocument();
    expect(screen.getByText("NSE:TCS")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "TC" } });
    rerender(<InstrumentAutocomplete value="TC" onChange={(val) => { current = val; }} />);
    expect(screen.getByText("NSE:TCS")).toBeInTheDocument();
    expect(screen.queryByText("NSE:RELIANCE")).not.toBeInTheDocument();
  });
});
