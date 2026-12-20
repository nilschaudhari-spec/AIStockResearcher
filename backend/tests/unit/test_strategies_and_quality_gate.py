"""Tests for predefined strategies API and AI research quality gate / adaptive scoring."""

import pytest
from httpx import AsyncClient

from app.ai.scoring.composite_score import (
    compute_composite_research_score,
    evaluate_research_quality_gate,
)


def test_adaptive_composite_score_and_quality_gate() -> None:
    # Adaptive re-weighting when fundamental/news unavailable should reflect technical & risk cleanly
    res = compute_composite_research_score(
        technical_score=82.0,
        fundamental_data={"status": "unavailable"},
        news_summary={"count": 0},
        risk_summary={"risk_score": 20.0},
    )
    assert res["composite_research_score"] > 75.0
    assert "fundamental" not in res["effective_weights"]
    assert "news" not in res["effective_weights"]

    # High-conviction quality gate when all checks pass
    gate_high = evaluate_research_quality_gate(
        technical={"trend": "bullish", "momentum": "strong", "technical_score": 78.0, "indicators": {"rsi_14": 60}},
        patterns={"volume_confirmation": {"confirmed": True, "relative_volume": 1.8}},
        fundamental_data={"status": "available"},
        news_summary={"count": 2},
        risk_summary={"risk_to_reward": 2.5, "approved": True, "position_sizing": {"qty": 10}, "liquidity": {"liquid_enough": True, "liquidity_tier": "high"}},
        freshness={"provider": "yahoo_finance", "quality_score": 100.0},
        contradictions=[],
        backtest_metrics={"total_trades": 12, "profit_factor": 1.8, "win_rate_pct": 62.0},
    )
    assert gate_high["conviction_tier"] == "high_conviction"
    assert gate_high["quality_gate_pass_pct"] == 100.0
    assert gate_high["data_completeness_pct"] == 100.0
    assert "cannot guarantee" in gate_high["accuracy_disclaimer"].lower() or "no ai" in gate_high["accuracy_disclaimer"].lower()

    # Low-conviction wait when risk rejected or contradictions present
    gate_low = evaluate_research_quality_gate(
        technical={"trend": "neutral", "momentum": "weak", "technical_score": 40.0},
        patterns={},
        fundamental_data={"status": "unavailable"},
        news_summary={"count": 0},
        risk_summary={"risk_to_reward": 1.0, "approved": False, "violations": ["R:R too low"]},
        freshness={"provider": "yahoo_finance", "quality_score": 100.0},
        contradictions=["Trend vs momentum conflict"],
    )
    assert gate_low["conviction_tier"] == "low_conviction_wait"


@pytest.mark.asyncio
async def test_predefined_strategies_endpoint(app_client: AsyncClient) -> None:
    await app_client.post(
        "/api/v1/auth/register",
        json={"email": "strat@example.com", "full_name": "Strat User", "password": "Password123!"},
    )
    login = await app_client.post(
        "/api/v1/auth/login",
        json={"email": "strat@example.com", "password": "Password123!"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    presets = await app_client.get("/api/v1/strategies/presets", headers=headers)
    assert presets.status_code == 200
    items = presets.json()
    assert len(items) >= 8
    assert any("EMA" in p["name"] for p in items)
