"""Deterministic, look-ahead-free strategy backtesting engine with full corporate actions support."""

import math
from typing import Sequence

from app.backtesting.corporate_actions import (
    adjust_candles_for_corporate_actions,
    apply_corporate_action_to_position,
    compute_price_factor,
    compute_terp,
    parse_corporate_actions,
)
from app.backtesting.execution_simulator import simulate_fill
from app.backtesting.metrics import compute_backtest_metrics
from app.backtesting.position_manager import OpenBacktestPosition
from app.backtesting.validation import validate_backtest_inputs
from app.indicators.base import candles_to_df
from app.indicators.ema import calculate_ema
from app.indicators.rsi import calculate_rsi
from app.market_data.base import CandleBar
from app.risk.position_sizing import fixed_risk_position_size
from app.utils.market_calendar import is_trading_day


def _compute_indicators(series_bars: Sequence[CandleBar], fast_len: int, slow_len: int):
    df = candles_to_df(series_bars)
    return (
        calculate_ema(df["close"], fast_len),
        calculate_ema(df["close"], slow_len),
        calculate_rsi(df["close"], 14),
    )


def run_backtest(
    bars: Sequence[CandleBar],
    strategy_config: dict | None = None,
    initial_capital: float = 1_000_000.0,
    benchmark_bars: Sequence[CandleBar] | None = None,
) -> dict:
    """Execute historical strategy simulation without look-ahead bias.

    Supports Bonus, Stock Split, Reverse Split / Consolidation, Rights Issue (with TERP),
    Dividend / Special Dividend, Demerger / Spin-off, and Merger adjustments, plus
    futures rollover slippage, Indian statutory costs, and benchmark alpha comparison.
    """
    cfg = strategy_config or {}
    warnings = validate_backtest_inputs(bars, initial_capital)
    fast_len = int(cfg.get("fast_ema", 9))
    slow_len = int(cfg.get("slow_ema", 21))
    rsi_entry_min = float(cfg.get("rsi_entry_min", 45.0))
    rsi_exit_max = float(cfg.get("rsi_exit_max", 80.0))
    stop_loss_pct = float(cfg.get("stop_loss_pct", 4.0))
    target_pct = float(cfg.get("target_pct", 8.0))
    trailing_stop_pct = cfg.get("trailing_stop_pct")
    risk_per_trade_pct = float(cfg.get("risk_per_trade_pct", 2.0))
    slippage_bps = float(cfg.get("slippage_bps", 5.0))
    segment = str(cfg.get("segment", "CASH_DELIVERY"))
    skip_holidays = bool(cfg.get("respect_indian_holidays", False))
    rollover_interval_bars = int(cfg.get("futures_rollover_bars", 0))
    rollover_cost_bps = float(cfg.get("futures_rollover_bps", 4.0))
    entry_mode = str(cfg.get("entry_mode", "ema_rsi")).strip().lower()
    adjust_historical_bars = bool(cfg.get("adjust_historical_bars", False))

    parsed_actions = parse_corporate_actions(cfg.get("corporate_actions"))
    ca_adjustment_log: list[dict] = []
    if adjust_historical_bars and parsed_actions:
        working_bars, ca_adjustment_log = adjust_candles_for_corporate_actions(bars, cfg.get("corporate_actions"))
        corporate_action_mode = "backward_adjusted_ohlcv"
    else:
        working_bars = list(bars)
        corporate_action_mode = "raw_bars_with_exdate_adjustment"

    ema_fast, ema_slow, rsi = _compute_indicators(working_bars, fast_len, slow_len)

    cash = initial_capital
    pos: OpenBacktestPosition | None = None
    pos_ca_count = 0
    trades: list[dict] = []
    equity_curve: list[dict] = []
    bars_in_pos = 0
    rollover_events = 0
    corporate_action_events = 0
    corporate_action_log: list[dict] = []
    applied_action_indices: set[int] = set()
    active_asof_actions: list = []

    total_dividends_received = 0.0
    total_rights_cash_outflow = 0.0
    total_fractional_cash = 0.0
    total_demerger_cash = 0.0

    for i in range(len(working_bars)):
        bar = working_bars[i]
        if skip_holidays and not is_trading_day(bar.timestamp.date()):
            continue

        day_key = bar.timestamp.date().isoformat()
        cum_close = working_bars[i - 1].close if i > 0 else bar.open
        indicators_dirty = False

        # Apply any corporate actions whose ex-date has arrived (each action fires exactly once)
        for act_idx, action in enumerate(parsed_actions):
            if act_idx in applied_action_indices or day_key < action.ex_date:
                continue
            applied_action_indices.add(act_idx)

            if adjust_historical_bars:
                # Bars are already backward-adjusted for price ratios; only credit cash-only dividends
                factor = compute_price_factor(action, cum_close)
                cash_delta = 0.0
                if pos is not None and action.action_type in ("dividend", "special_dividend") and not action.adjust_price:
                    cash_delta = round(action.dividend * pos.quantity, 2)
                    cash = round(cash + cash_delta, 2)
                    total_dividends_received = round(total_dividends_received + cash_delta, 2)
                    pos_ca_count += 1
                    corporate_action_events += 1
                elif pos is not None:
                    pos_ca_count += 1
                    corporate_action_events += 1
                terp_val = (
                    round(compute_terp(cum_close, action.rights_shares, action.existing_shares, action.issue_price), 4)
                    if action.action_type == "rights_issue"
                    else None
                )
                corporate_action_log.append(
                    {
                        "ex_date": action.ex_date,
                        "type": action.action_type,
                        "description": action.description,
                        "price_factor": round(factor, 6),
                        "share_multiplier": round(action.ratio, 6),
                        "qty_before": pos.quantity if pos else 0,
                        "qty_after": pos.quantity if pos else 0,
                        "entry_price_before": round(pos.entry_price, 4) if pos else 0.0,
                        "entry_price_after": round(pos.entry_price, 4) if pos else 0.0,
                        "cash_delta": cash_delta,
                        "fractional_cash": 0.0,
                        "terp": terp_val,
                        "subscribed": False,
                        "applied_to_position": pos is not None,
                        "mode": "backward_adjusted_ohlcv",
                    }
                )
                continue

            # Raw OHLCV mode: backward-adjust indicator closes as-of current bar (no look-ahead!)
            active_asof_actions.append(action)
            indicators_dirty = True

            if pos is not None:
                pos, cash, event = apply_corporate_action_to_position(
                    action=action,
                    pos=pos,
                    cash=cash,
                    cum_close=cum_close,
                    ex_open=bar.open,
                )
                corporate_action_events += 1
                pos_ca_count += 1
                corporate_action_log.append(event)

                if action.action_type in ("dividend", "special_dividend") and event["cash_delta"] > 0:
                    total_dividends_received = round(total_dividends_received + event["cash_delta"], 2)
                elif action.action_type == "rights_issue" and event["subscribed"]:
                    sub_cost = max(0.0, event["fractional_cash"] - event["cash_delta"])
                    total_rights_cash_outflow = round(total_rights_cash_outflow + sub_cost, 2)
                elif action.action_type == "demerger" and event["cash_delta"] > 0:
                    total_demerger_cash = round(total_demerger_cash + event["cash_delta"], 2)
                if event["fractional_cash"] > 0:
                    total_fractional_cash = round(total_fractional_cash + event["fractional_cash"], 2)
            else:
                factor = compute_price_factor(action, cum_close)
                terp_val = (
                    round(compute_terp(cum_close, action.rights_shares, action.existing_shares, action.issue_price), 4)
                    if action.action_type == "rights_issue"
                    else None
                )
                corporate_action_log.append(
                    {
                        "ex_date": action.ex_date,
                        "type": action.action_type,
                        "description": action.description,
                        "price_factor": round(factor, 6),
                        "share_multiplier": round(action.ratio, 6),
                        "qty_before": 0,
                        "qty_after": 0,
                        "entry_price_before": 0.0,
                        "entry_price_after": 0.0,
                        "cash_delta": 0.0,
                        "fractional_cash": 0.0,
                        "terp": terp_val,
                        "subscribed": False,
                        "applied_to_position": False,
                    }
                )

        if indicators_dirty and active_asof_actions:
            asof_raw = [a.raw | {"ex_date": a.ex_date, "type": a.action_type} for a in active_asof_actions]
            asof_bars, _ = adjust_candles_for_corporate_actions(working_bars[: i + 1], asof_raw)
            # Recompute indicators strictly on bars [0..i] adjusted to bar i's share basis (zero look-ahead)
            ema_fast_asof, ema_slow_asof, rsi_asof = _compute_indicators(asof_bars, fast_len, slow_len)
            ema_fast.iloc[: i + 1] = ema_fast_asof.iloc[: i + 1].values
            ema_slow.iloc[: i + 1] = ema_slow_asof.iloc[: i + 1].values
            rsi.iloc[: i + 1] = rsi_asof.iloc[: i + 1].values

        if pos is not None and rollover_interval_bars > 0 and i > 0 and i % rollover_interval_bars == 0:
            roll_fee = round(pos.quantity * bar.open * (rollover_cost_bps / 10_000.0), 2)
            cash = max(0.0, cash - roll_fee)
            pos.entry_charges += roll_fee
            rollover_events += 1

        # 1. Check stop/target or signal-based exit on current bar
        if pos is not None:
            bars_in_pos += 1
            pos.update_trailing_stop(bar.high)
            exit_price: float | None = None
            exit_reason = ""

            if entry_mode != "buy_and_hold":
                if bar.low <= pos.stop_loss:
                    exit_price = min(bar.open, pos.stop_loss) if bar.open < pos.stop_loss else pos.stop_loss
                    exit_reason = "stop_loss"
                elif bar.high >= pos.target_price:
                    exit_price = max(bar.open, pos.target_price) if bar.open > pos.target_price else pos.target_price
                    exit_reason = "target"
                elif i >= 1 and i - 1 >= slow_len:
                    prev_fast = ema_fast.iloc[i - 1]
                    prev_slow = ema_slow.iloc[i - 1]
                    prev_rsi = rsi.iloc[i - 1]
                    if prev_fast < prev_slow or (not pd_isna(prev_rsi) and prev_rsi >= rsi_exit_max):
                        exit_price = bar.open
                        exit_reason = "signal_exit"

            if exit_price is not None:
                fill = simulate_fill(
                    bar, "SELL", pos.quantity, slippage_bps=slippage_bps, segment=segment, override_price=exit_price
                )
                proceeds = fill["turnover"] - fill["charges"]
                cash += proceeds
                gross_pnl = (fill["fill_price"] - pos.entry_price) * pos.quantity
                net_pnl = gross_pnl - pos.entry_charges - fill["charges"]
                trades.append(
                    {
                        "entry_time": pos.entry_time.isoformat(),
                        "exit_time": bar.timestamp.isoformat(),
                        "entry_price": pos.entry_price,
                        "exit_price": fill["fill_price"],
                        "quantity": pos.quantity,
                        "gross_pnl": round(gross_pnl, 2),
                        "charges": round(pos.entry_charges + fill["charges"], 2),
                        "net_pnl": round(net_pnl, 2),
                        "exit_reason": exit_reason,
                        "corporate_actions_applied": pos_ca_count,
                    }
                )
                pos = None
                pos_ca_count = 0

        # 2. Check signal-based entry strictly from prior bar i-1 (no look-ahead bias)
        should_enter = False
        if pos is None:
            if entry_mode == "buy_and_hold":
                should_enter = i == 0
            elif i >= 1 and i - 1 >= slow_len:
                prev_fast = ema_fast.iloc[i - 1]
                prev_slow = ema_slow.iloc[i - 1]
                prev_rsi = rsi.iloc[i - 1]
                should_enter = prev_fast > prev_slow and (pd_isna(prev_rsi) or prev_rsi >= rsi_entry_min)

        if should_enter:
            est_entry = bar.open
            if entry_mode == "buy_and_hold":
                alloc_pct = float(cfg.get("buy_and_hold_alloc_pct", 0.5))
                qty = int((cash * alloc_pct) // max(0.01, est_entry))
            else:
                est_sl = est_entry * (1.0 - stop_loss_pct / 100.0)
                sizing = fixed_risk_position_size(cash, risk_per_trade_pct, est_entry, est_sl)
                max_affordable = int((cash * 0.95) // max(1.0, est_entry))
                qty = min(sizing["quantity"], max_affordable)
            if qty > 0:
                fill = simulate_fill(bar, "BUY", qty, slippage_bps=slippage_bps, segment=segment)
                total_cost = fill["turnover"] + fill["charges"]
                if total_cost <= cash:
                    cash -= total_cost
                    sl = fill["fill_price"] * (1.0 - stop_loss_pct / 100.0)
                    tp = fill["fill_price"] * (1.0 + target_pct / 100.0)
                    pos = OpenBacktestPosition(
                        entry_time=bar.timestamp,
                        entry_price=fill["fill_price"],
                        quantity=qty,
                        stop_loss=round(sl, 4),
                        target_price=round(tp, 4),
                        trailing_stop_pct=float(trailing_stop_pct) if trailing_stop_pct else None,
                        highest_seen=bar.high,
                        entry_charges=fill["charges"],
                    )
                    pos_ca_count = 0

        mark_to_market = cash + (pos.quantity * bar.close if pos is not None else 0.0)
        equity_curve.append({"timestamp": bar.timestamp.isoformat(), "equity": round(mark_to_market, 2)})

    open_position_summary = (
        {
            "entry_time": pos.entry_time.isoformat(),
            "entry_price": pos.entry_price,
            "quantity": pos.quantity,
            "stop_loss": pos.stop_loss,
            "target_price": pos.target_price,
            "market_value": round(pos.quantity * working_bars[-1].close, 2) if working_bars else 0.0,
            "corporate_actions_applied": pos_ca_count,
        }
        if pos is not None
        else None
    )

    bench_closes = [b.close for b in benchmark_bars] if benchmark_bars else None
    metrics = compute_backtest_metrics(
        initial_capital, equity_curve, trades, bars_in_pos, len(working_bars), benchmark_closes=bench_closes
    )
    return {
        "initial_capital": initial_capital,
        "final_equity": equity_curve[-1]["equity"] if equity_curve else initial_capital,
        "ending_cash": round(cash, 2),
        "open_position": open_position_summary,
        "metrics": metrics,
        "trades": trades,
        "equity_curve": equity_curve,
        "warnings": warnings,
        "rollover_events": rollover_events,
        "corporate_action_mode": corporate_action_mode,
        "corporate_action_events": corporate_action_events,
        "corporate_action_log": corporate_action_log,
        "corporate_action_price_factors": ca_adjustment_log,
        "corporate_action_cash_summary": {
            "dividends_received": total_dividends_received,
            "rights_cash_outflow": total_rights_cash_outflow,
            "fractional_cash_in_lieu": total_fractional_cash,
            "demerger_cash_credit": total_demerger_cash,
        },
    }


def pd_isna(val: object) -> bool:
    try:
        return val is None or math.isnan(float(val))  # type: ignore[arg-type]
    except Exception:
        return True
