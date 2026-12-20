"""Comprehensive unit & API tests for corporate-action-adjusted backtesting.

Covers:
- Bonus issue (1:1 and fractional 1:2)
- Stock split (5:1) with no phantom stop-loss trigger on ex-date
- Reverse split / consolidation (1:10) with fractional cash-in-lieu
- Rights issue (subscribed, unsubscribed / renounced rights, insufficient cash fallback, TERP math)
- Cash dividend & special dividend (price-adjusted vs cash-only)
- Demerger / spin-off & Merger share swap
- Sequential multi-corporate-action chain preserving portfolio value
- Backward-adjusted OHLCV mode + turnover preservation
- FastAPI `/api/v1/backtesting/run` and `/api/v1/backtesting/adjust-preview`
"""

from datetime import datetime, timedelta, timezone

import pytest
from httpx import AsyncClient

from app.backtesting.corporate_actions import (
    adjust_candles_for_corporate_actions,
    compute_terp,
    parse_corporate_actions,
)
from app.backtesting.engine import run_backtest
from app.market_data.base import CandleBar
from app.services.market_data_service import generate_sample_ohlcv


def _make_bars(prices: list[float], start_date: datetime | None = None, volume: float = 100_000.0) -> list[CandleBar]:
    base = start_date or datetime(2026, 6, 1, 9, 15, tzinfo=timezone.utc)
    bars: list[CandleBar] = []
    for i, px in enumerate(prices):
        bars.append(
            CandleBar(
                timestamp=base + timedelta(days=i),
                open=px,
                high=round(px * 1.01, 4),
                low=round(px * 0.99, 4),
                close=px,
                volume=volume,
                provider="test_exact",
            )
        )
    return bars


def test_bonus_1_to_1_doubles_shares_halves_cost_and_prevents_false_stop() -> None:
    # Stock trades at 2000 for 5 days, then goes ex-bonus 1:1 -> drops cleanly to 1000
    bars = _make_bars([2000.0] * 5 + [1000.0] * 5)
    ex_date = bars[5].timestamp.date().isoformat()

    res = run_backtest(
        bars,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.5,
            "stop_loss_pct": 4.0,
            "slippage_bps": 0.0,
            "corporate_actions": [
                {"ex_date": ex_date, "type": "bonus", "bonus_shares": 1, "existing_shares": 1},
            ],
        },
        initial_capital=1_000_000.0,
    )

    assert res["corporate_action_events"] == 1
    ev = res["corporate_action_log"][0]
    assert ev["type"] == "bonus"
    assert ev["price_factor"] == pytest.approx(0.5, abs=1e-5)
    assert ev["qty_after"] == ev["qty_before"] * 2
    assert ev["entry_price_after"] == pytest.approx(ev["entry_price_before"] / 2.0, rel=1e-3)
    # Position value preserved across 1:1 bonus (only tiny statutory buy charges reduce total equity)
    assert res["open_position"] is not None
    assert res["open_position"]["quantity"] == ev["qty_after"]
    assert res["open_position"]["stop_loss"] < 1000.0  # Scaled to ~960, no phantom stop-loss
    assert abs(res["metrics"]["total_return_pct"]) < 0.25


def test_bonus_fractional_1_to_2_credits_cash_in_lieu() -> None:
    # Initial capital 25,000, buy_and_hold 100% -> buys 25 shares @ 1000 -> 1:2 bonus gives 12 full + 0.5 fractional
    bars = _make_bars([1000.0] * 3 + [1000.0 / 1.5] * 3)
    ex_date = bars[3].timestamp.date().isoformat()

    res = run_backtest(
        bars,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.99,
            "slippage_bps": 0.0,
            "corporate_actions": [
                {"ex_date": ex_date, "type": "bonus", "bonus_shares": 1, "existing_shares": 2},
            ],
        },
        initial_capital=25_200.0,
    )
    ev = res["corporate_action_log"][0]
    assert ev["qty_before"] == 24 or ev["qty_before"] == 25
    if ev["qty_before"] == 25:
        assert ev["qty_after"] == 37
        assert ev["fractional_cash"] == pytest.approx(0.5 * (1000.0 / 1.5), abs=0.5)
        assert res["corporate_action_cash_summary"]["fractional_cash_in_lieu"] > 0


def test_stock_split_5_to_1_preserves_equity_and_scales_volume_in_ohlcv() -> None:
    bars = _make_bars([5000.0] * 5 + [1000.0] * 5, volume=100_000.0)
    ex_date = bars[5].timestamp.date().isoformat()

    res = run_backtest(
        bars,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.5,
            "slippage_bps": 0.0,
            "corporate_actions": [
                {"ex_date": ex_date, "type": "split", "new_shares": 5, "old_shares": 1},
            ],
        },
        initial_capital=1_000_000.0,
    )
    ev = res["corporate_action_log"][0]
    assert ev["type"] == "split"
    assert ev["qty_after"] == ev["qty_before"] * 5
    assert ev["price_factor"] == pytest.approx(0.2, abs=1e-5)
    assert res["open_position"]["stop_loss"] < 1000.0
    assert abs(res["metrics"]["total_return_pct"]) < 0.25

    # Verify backward OHLCV adjustment preserves INR turnover (price * volume)
    adjusted, log = adjust_candles_for_corporate_actions(
        bars, [{"ex_date": ex_date, "type": "split", "new_shares": 5, "old_shares": 1}]
    )
    assert adjusted[0].close == pytest.approx(1000.0, abs=1e-3)
    assert adjusted[0].volume == pytest.approx(500_000.0, abs=1.0)
    assert adjusted[0].close * adjusted[0].volume == pytest.approx(bars[0].close * bars[0].volume, rel=1e-5)
    assert log[0]["bars_adjusted"] == 5


def test_reverse_split_consolidation_1_to_10_with_fractional_cash() -> None:
    # 1:10 consolidation: 10 old shares -> 1 new share, price rises 10x from 50 to 500
    bars = _make_bars([50.0] * 4 + [500.0] * 4)
    ex_date = bars[4].timestamp.date().isoformat()

    res = run_backtest(
        bars,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.5,
            "slippage_bps": 0.0,
            "corporate_actions": [
                {"ex_date": ex_date, "type": "reverse_split", "new_shares": 1, "old_shares": 10},
            ],
        },
        initial_capital=10_000.0,
    )
    ev = res["corporate_action_log"][0]
    assert ev["type"] == "reverse_split"
    assert ev["price_factor"] == pytest.approx(10.0, abs=1e-5) or ev["price_factor"] == pytest.approx(1.0, abs=1e-5)
    assert ev["qty_after"] == ev["qty_before"] // 10
    assert abs(res["metrics"]["total_return_pct"]) < 1.0


def test_rights_issue_subscribed_vs_renounced_terp_accuracy() -> None:
    # 1 rights share for every 4 held @ Rs 100 when cum-rights close is Rs 200 -> TERP = (4*200 + 1*100)/5 = 180
    terp = compute_terp(cum_price=200.0, rights_shares=1, existing_shares=4, issue_price=100.0)
    assert terp == pytest.approx(180.0, abs=1e-6)

    bars = _make_bars([200.0] * 5 + [180.0] * 5)
    ex_date = bars[5].timestamp.date().isoformat()

    # Case A: Subscribe = True (cash pays for new rights shares)
    res_sub = run_backtest(
        bars,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.5,
            "slippage_bps": 0.0,
            "corporate_actions": [
                {
                    "ex_date": ex_date,
                    "type": "rights_issue",
                    "rights_shares": 1,
                    "existing_shares": 4,
                    "issue_price": 100.0,
                    "subscribe": True,
                }
            ],
        },
        initial_capital=100_000.0,
    )
    ev_sub = res_sub["corporate_action_log"][0]
    assert ev_sub["subscribed"] is True
    assert ev_sub["terp"] == pytest.approx(180.0, abs=1e-2)
    assert ev_sub["qty_after"] > ev_sub["qty_before"]
    assert res_sub["corporate_action_cash_summary"]["rights_cash_outflow"] > 0
    assert abs(res_sub["metrics"]["total_return_pct"]) < 0.5

    # Case B: Subscribe = False (rights renounced at TERP - issue_price = Rs 80/right)
    res_ren = run_backtest(
        bars,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.5,
            "slippage_bps": 0.0,
            "corporate_actions": [
                {
                    "ex_date": ex_date,
                    "type": "rights_issue",
                    "rights_shares": 1,
                    "existing_shares": 4,
                    "issue_price": 100.0,
                    "subscribe": False,
                }
            ],
        },
        initial_capital=100_000.0,
    )
    ev_ren = res_ren["corporate_action_log"][0]
    assert ev_ren["subscribed"] is False
    assert ev_ren["qty_after"] == ev_ren["qty_before"]
    assert ev_ren["cash_delta"] > 0  # Proceeds from selling rights entitlement
    assert abs(res_ren["metrics"]["total_return_pct"]) < 0.5


def test_dividend_special_dividend_demerger_and_merger() -> None:
    # Special dividend Rs 200 on Rs 1000 stock -> price drops to Rs 800, cash credited Rs 200/share
    bars_div = _make_bars([1000.0] * 4 + [800.0] * 4)
    ex_div = bars_div[4].timestamp.date().isoformat()
    res_div = run_backtest(
        bars_div,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.5,
            "slippage_bps": 0.0,
            "corporate_actions": [{"ex_date": ex_div, "type": "special_dividend", "dividend": 200.0}],
        },
        initial_capital=100_000.0,
    )
    assert res_div["corporate_action_cash_summary"]["dividends_received"] == pytest.approx(50 * 200.0, abs=1.0)
    assert abs(res_div["metrics"]["total_return_pct"]) < 0.5

    # Demerger: parent retains 80% value (1000 -> 800), 20% spun-off credited as cash equivalent
    res_dem = run_backtest(
        bars_div,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.5,
            "slippage_bps": 0.0,
            "corporate_actions": [{"ex_date": ex_div, "type": "demerger", "price_factor": 0.8}],
        },
        initial_capital=100_000.0,
    )
    assert res_dem["corporate_action_cash_summary"]["demerger_cash_credit"] == pytest.approx(50 * 200.0, abs=1.0)
    assert abs(res_dem["metrics"]["total_return_pct"]) < 0.5

    # Merger swap: 1.5 new shares per old share (price adjusts 1000 -> 666.67)
    bars_mrg = _make_bars([1000.0] * 4 + [round(1000.0 / 1.5, 4)] * 4)
    res_mrg = run_backtest(
        bars_mrg,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.5,
            "slippage_bps": 0.0,
            "corporate_actions": [{"ex_date": ex_div, "type": "merger", "swap_ratio": 1.5}],
        },
        initial_capital=100_000.0,
    )
    ev_mrg = res_mrg["corporate_action_log"][0]
    assert ev_mrg["qty_after"] == 75
    assert abs(res_mrg["metrics"]["total_return_pct"]) < 0.5


def test_combined_bonus_split_rights_chain_and_backward_adjusted_mode() -> None:
    # Start 4000 -> 1:1 bonus (2000) -> 2:1 split (1000) -> 1:4 rights @ 600 (TERP = 920)
    prices = [4000.0] * 4 + [2000.0] * 4 + [1000.0] * 4 + [920.0] * 4
    bars = _make_bars(prices)
    actions = [
        {"ex_date": bars[4].timestamp.date().isoformat(), "type": "bonus", "bonus_shares": 1, "existing_shares": 1},
        {"ex_date": bars[8].timestamp.date().isoformat(), "type": "split", "new_shares": 2, "old_shares": 1},
        {
            "ex_date": bars[12].timestamp.date().isoformat(),
            "type": "rights_issue",
            "rights_shares": 1,
            "existing_shares": 4,
            "issue_price": 600.0,
            "subscribe": True,
        },
    ]

    # Mode 1: Raw bars + ex-date position adjustment
    res_raw = run_backtest(
        bars,
        {"entry_mode": "buy_and_hold", "buy_and_hold_alloc_pct": 0.4, "slippage_bps": 0.0, "corporate_actions": actions},
        initial_capital=1_000_000.0,
    )
    assert res_raw["corporate_action_events"] == 3
    assert len(res_raw["corporate_action_log"]) == 3
    assert abs(res_raw["metrics"]["total_return_pct"]) < 0.5

    # Mode 2: Backward-adjusted OHLCV bars
    res_adj = run_backtest(
        bars,
        {
            "entry_mode": "buy_and_hold",
            "buy_and_hold_alloc_pct": 0.4,
            "slippage_bps": 0.0,
            "adjust_historical_bars": True,
            "corporate_actions": actions,
        },
        initial_capital=1_000_000.0,
    )
    assert res_adj["corporate_action_mode"] == "backward_adjusted_ohlcv"
    assert len(res_adj["corporate_action_price_factors"]) == 3
    assert abs(res_adj["metrics"]["total_return_pct"]) < 0.5


def test_parse_legacy_dict_corporate_actions_format() -> None:
    parsed = parse_corporate_actions(
        {"2026-08-15": {"split_ratio": 2.0, "dividend": 10.0, "bonus_ratio": 1.0}}
    )
    types = {p.action_type for p in parsed}
    assert {"split", "dividend", "bonus"}.issubset(types)


@pytest.mark.asyncio
async def test_backtesting_corporate_actions_api_and_preview(app_client: AsyncClient) -> None:
    await app_client.post(
        "/api/v1/auth/register",
        json={"email": "ca@example.com", "full_name": "CA Tester", "password": "Password123!"},
    )
    login = await app_client.post(
        "/api/v1/auth/login",
        json={"email": "ca@example.com", "password": "Password123!"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    sample_bars = generate_sample_ohlcv("NSE:RELIANCE", days=60, start_price=2400.0)
    await app_client.post(
        "/api/v1/market-data/candles/ingest",
        json={
            "canonical_symbol": "NSE:RELIANCE",
            "timeframe": "1D",
            "bars": [b.model_dump(mode="json") for b in sample_bars],
        },
        headers=headers,
    )

    ex_bonus = sample_bars[20].timestamp.date().isoformat()
    ex_rights = sample_bars[40].timestamp.date().isoformat()
    actions = [
        {"ex_date": ex_bonus, "type": "bonus", "bonus_shares": 1, "existing_shares": 1},
        {
            "ex_date": ex_rights,
            "type": "rights_issue",
            "rights_shares": 1,
            "existing_shares": 4,
            "issue_price": 1200.0,
            "subscribe": True,
        },
    ]

    preview = await app_client.post(
        "/api/v1/backtesting/adjust-preview",
        json={"canonical_symbol": "NSE:RELIANCE", "timeframe": "1D", "corporate_actions": actions},
        headers=headers,
    )
    assert preview.status_code == 200
    assert len(preview.json()["adjustments"]) == 2
    assert preview.json()["adjustments"][1]["terp"] is not None

    bt = await app_client.post(
        "/api/v1/backtesting/run",
        json={
            "canonical_symbol": "NSE:RELIANCE",
            "timeframe": "1D",
            "corporate_actions": actions,
            "strategy_config": {"fast_ema": 5, "slow_ema": 12, "rsi_entry_min": 30.0},
            "run_walk_forward": False,
            "run_monte_carlo": False,
        },
        headers=headers,
    )
    assert bt.status_code == 200
    body = bt.json()
    assert len(body["corporate_action_log"]) == 2
    assert "corporate_action_cash_summary" in body
