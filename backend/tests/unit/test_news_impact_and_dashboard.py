"""Unit tests for plain-English news impact, scanner trade plans, and global overview helpers."""

from app.market_data.global_overview import _compute_daily_quote, _summarize_breadth
from app.news_intelligence.entity_extraction import extract_entities, friendly_stock_name
from app.news_intelligence.impact import build_plain_english_impact
from app.scanner.engine import _compute_trade_plan


def test_plain_english_news_impact_multi_stock():
    symbols, sectors = extract_entities("TCS and Infosys profit beats estimates after strong order win")
    assert "NSE:TCS" in symbols
    assert "NSE:INFY" in symbols
    assert "IT" in sectors
    assert "Tata Consultancy" in friendly_stock_name("NSE:TCS")

    details = build_plain_english_impact(
        title="TCS and Infosys profit beats estimates",
        summary="Strong margins",
        event_type="earnings",
        sentiment_label="positive",
        sentiment_score=0.9,
        impact_score=0.82,
        symbols=symbols,
        sectors=sectors,
    )
    assert details["impact_level"] == "High Impact"
    assert "Positive" in details["direction"]
    assert len(details["stock_impacts"]) == 2
    assert details["stock_impacts"][0]["simple_reason"]
    assert details["stock_impacts"][0]["what_to_watch"]
    assert details["stock_impacts"][0]["time_horizon"]


def test_plain_english_news_impact_broad_market_negative():
    details = build_plain_english_impact(
        title="RBI warns on inflation pressure",
        summary="Macro risk rises",
        event_type="macro",
        sentiment_label="negative",
        sentiment_score=-0.7,
        impact_score=0.75,
        symbols=[],
        sectors=["Banking", "Macro"],
    )
    assert len(details["stock_impacts"]) == 1
    assert details["stock_impacts"][0]["symbol"] == "MARKET"
    assert "Negative" in details["direction"]
    assert "Banking" in details["sector_ripple"]


def test_scanner_trade_plan_buy_hold_sell():
    buy_plan = _compute_trade_plan(
        price=1000.0,
        atr=20.0,
        rsi=62.0,
        trend="bullish",
        technical_score=74.0,
        research_score=72.0,
        recent_low=965.0,
        recent_high=1015.0,
        rel_vol=1.8,
    )
    assert buy_plan["recommendation"] == "BUY"
    assert buy_plan["stop_loss"] < buy_plan["entry_price"] < buy_plan["target_price"]
    assert buy_plan["risk_reward_ratio"] >= 1.5

    sell_plan = _compute_trade_plan(
        price=1000.0,
        atr=20.0,
        rsi=36.0,
        trend="bearish",
        technical_score=32.0,
        research_score=30.0,
        recent_low=985.0,
        recent_high=1030.0,
        rel_vol=1.5,
    )
    assert sell_plan["recommendation"] == "SELL"
    assert sell_plan["target_price"] < sell_plan["entry_price"] < sell_plan["stop_loss"]
    assert sell_plan["risk_reward_ratio"] >= 1.5

    hold_plan = _compute_trade_plan(
        price=1000.0,
        atr=18.0,
        rsi=50.0,
        trend="neutral",
        technical_score=50.0,
        research_score=50.0,
        recent_low=970.0,
        recent_high=1025.0,
        rel_vol=1.0,
    )
    assert hold_plan["recommendation"] == "HOLD"
    assert hold_plan["stop_loss"] < hold_plan["target_price"]


def test_daily_quote_and_exchange_breadth():
    sample_chart = {
        "meta": {"regularMarketPrice": 205.0, "regularMarketTime": 1797589000},
        "indicators": {"quote": [{"close": [190.0, 195.0, 200.0, 205.0]}]},
    }
    res = _compute_daily_quote(sample_chart)
    assert res is not None
    last_p, prev_p, chg_pct, _ = res
    assert last_p == 205.0
    assert prev_p == 200.0
    assert chg_pct == 2.5

    b = _summarize_breadth("NSE", "Nifty 50 live constituents", [1.2, 0.5, -0.8, 0.01], 2646)
    assert b["exchange"] == "NSE"
    assert b["advances"] == 2
    assert b["declines"] == 1
    assert b["unchanged"] == 1
    assert b["sampled_count"] == 4
    assert b["total_listed_db"] == 2646
    assert b["ad_ratio"] == 2.0
