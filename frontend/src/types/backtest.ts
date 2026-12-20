export interface BacktestMetrics {
  total_return_pct: number;
  cagr_pct: number;
  win_rate_pct: number;
  profit_factor: number;
  expectancy: number;
  avg_win: number;
  avg_loss: number;
  max_drawdown_pct: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  exposure_pct: number;
  total_trades: number;
  benchmark_return_pct?: number | null;
  alpha_pct?: number | null;
}

export interface CorporateActionInput {
  ex_date: string;
  type: "bonus" | "split" | "reverse_split" | "rights_issue" | "dividend" | "special_dividend" | "demerger" | "merger";
  bonus_shares?: number;
  existing_shares?: number;
  new_shares?: number;
  old_shares?: number;
  rights_shares?: number;
  issue_price?: number;
  subscribe?: boolean;
  dividend?: number;
  adjust_price?: boolean;
  price_factor?: number;
  swap_ratio?: number;
}

export interface CorporateActionLogItem {
  ex_date: string;
  type: string;
  description: string;
  price_factor: number;
  share_multiplier: number;
  qty_before: number;
  qty_after: number;
  entry_price_before: number;
  entry_price_after: number;
  cash_delta: number;
  fractional_cash: number;
  terp?: number | null;
  subscribed?: boolean;
  applied_to_position?: boolean;
}

export interface CorporateActionCashSummary {
  dividends_received: number;
  rights_cash_outflow: number;
  fractional_cash_in_lieu: number;
  demerger_cash_credit: number;
}

export interface BacktestResponse {
  id: string;
  canonical_symbol: string;
  timeframe: string;
  initial_capital: number;
  final_equity: number;
  ending_cash?: number;
  metrics: BacktestMetrics;
  trades: Array<Record<string, unknown>>;
  equity_curve: Array<{ timestamp: string; equity: number }>;
  walk_forward?: Record<string, unknown>;
  monte_carlo?: Record<string, unknown>;
  corporate_action_mode?: string;
  corporate_action_events?: number;
  corporate_action_log?: CorporateActionLogItem[];
  corporate_action_cash_summary?: CorporateActionCashSummary;
}
