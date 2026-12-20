"""Configurable weighted composite research score & multi-factor quality gate.

Note: Never represents composite score as a guaranteed probability of profit.
The quality gate measures evidence completeness and signal confluence to reduce
noisy low-conviction setups.
"""

from app.ai.scoring.fundamental_score import compute_fundamental_component_score
from app.ai.scoring.news_score import compute_news_component_score
from app.ai.scoring.risk_score import compute_risk_component_score
from app.ai.scoring.technical_score import compute_technical_component_score


def evaluate_research_quality_gate(
    technical: dict | None,
    patterns: dict | None,
    fundamental_data: dict | None,
    news_summary: dict | None,
    risk_summary: dict | None,
    freshness: dict | None,
    contradictions: list[str] | None = None,
    backtest_metrics: dict | None = None,
) -> dict:
    """Evaluate strict multi-factor confluence & evidence completeness checks."""
    tech = technical or {}
    pat = patterns or {}
    risk = risk_summary or {}
    fresh = freshness or {}
    contras = contradictions or []
    bt = backtest_metrics or {}

    checks: list[dict[str, object]] = []

    def add_check(name: str, passed: bool, detail: str) -> None:
        checks.append({"check": name, "passed": bool(passed), "detail": detail})

    # 1. Data freshness & quality
    q_score = float(fresh.get("quality_score", 0.0) or 0.0)
    add_check("Market Data Quality", q_score >= 90.0 or bool(fresh.get("provider")), f"Quality score {q_score:.0f}/100 ({fresh.get('provider', 'unknown')})")

    # 2. Trend & momentum alignment
    trend = str(tech.get("trend", "neutral")).lower()
    momentum = str(tech.get("momentum", "moderate")).lower()
    add_check("Trend & Momentum Aligned", trend in ("bullish", "bearish") and momentum in ("strong", "moderate", "expanding"), f"Trend={trend}, Momentum={momentum}")

    # 3. Technical strength threshold
    t_score = float(tech.get("technical_score", 0.0) or 0.0)
    add_check("Technical Signal Strength", t_score >= 60.0, f"Technical score {t_score:.1f}/100 (target >= 60)")

    # 4. Volume confirmation
    vol = pat.get("volume_confirmation", {}) or {}
    vol_ok = bool(vol.get("confirmed", False)) or float(vol.get("relative_volume", 0.0) or 0.0) >= 1.0
    add_check("Volume Confirmation", vol_ok, f"Relative volume {vol.get('relative_volume', '—')}x")

    # 5. Risk-to-Reward discipline (>= 2.0)
    rr = float(risk.get("risk_to_reward", 0.0) or 0.0)
    add_check("Risk-to-Reward Ratio", rr >= 2.0, f"R:R = 1:{rr:.2f} (target >= 1:2.0)")

    # 6. Independent Risk Engine Approval
    risk_approved = bool(risk.get("approved", False))
    add_check("Independent Risk Guardrails", risk_approved, "All position & exposure limits passed" if risk_approved else f"Violations: {risk.get('violations', [])}")

    # 7. Liquidity check
    liq = risk.get("liquidity", {}) or {}
    liq_ok = bool(liq.get("liquid_enough", False))
    add_check("Liquidity Depth", liq_ok, f"Tier: {liq.get('liquidity_tier', 'unknown')}")

    # 8. Contradiction check (no unresolved major conflicts)
    add_check("Signal Consistency (No Conflicts)", len(contras) == 0, f"{len(contras)} contradictory signals detected")

    # 9. Historical backtest signal check (if available)
    if bt and bt.get("total_trades") is not None and int(bt.get("total_trades", 0)) >= 3:
        pf = float(bt.get("profit_factor", 0.0) or 0.0)
        wr = float(bt.get("win_rate_pct", 0.0) or 0.0)
        add_check("Historical Backtest Edge", pf >= 1.2, f"Profit factor {pf:.2f}, Win rate {wr:.1f}% ({bt.get('total_trades')} trades)")

    passed_count = sum(1 for c in checks if c["passed"])
    total_count = len(checks)
    quality_pct = round((passed_count / max(1, total_count)) * 100.0, 1)

    if quality_pct >= 85.0 and risk_approved and rr >= 2.0 and len(contras) == 0:
        conviction = "high_conviction"
    elif quality_pct >= 62.5 and risk_approved:
        conviction = "moderate_conviction"
    else:
        conviction = "low_conviction_wait"

    # Data completeness across all intelligence pillars
    pillars = {
        "market_data": bool(fresh.get("provider")),
        "technical": bool(tech.get("indicators")),
        "patterns": bool(pat),
        "risk": bool(risk.get("position_sizing")),
        "fundamental": bool(fundamental_data and fundamental_data.get("status") != "unavailable"),
        "news": bool(news_summary and (news_summary.get("count", 0) or 0) > 0),
        "backtest": bool(bt and bt.get("total_trades") is not None),
    }
    completeness_pct = round((sum(1 for v in pillars.values() if v) / len(pillars)) * 100.0, 1)

    return {
        "conviction_tier": conviction,
        "quality_gate_pass_pct": quality_pct,
        "checks_passed": passed_count,
        "checks_total": total_count,
        "data_completeness_pct": completeness_pct,
        "checks": checks,
        "pillars_available": pillars,
        "accuracy_disclaimer": (
            "No AI or strategy can guarantee >90% profitable trades in real markets. "
            "This multi-factor quality gate filters low-confluence setups and targets >90% "
            "research rigor and evidence reliability."
        ),
    }


def compute_composite_research_score(
    technical_score: float,
    fundamental_data: dict | None,
    news_summary: dict | None,
    risk_summary: dict | None,
    weights: dict[str, float] | None = None,
) -> dict:
    w = weights or {
        "technical": 0.40,
        "fundamental": 0.30,
        "news": 0.15,
        "risk_safety": 0.15,
    }
    f_score = compute_fundamental_component_score(fundamental_data)
    n_score = compute_news_component_score(news_summary)
    r_score = compute_risk_component_score(risk_summary)
    safety_score = max(0.0, 100.0 - r_score)

    # Re-normalize weights gracefully when fundamental or news feeds are unavailable
    effective_weights = dict(w)
    if not fundamental_data or fundamental_data.get("status") == "unavailable":
        redistrib = effective_weights.pop("fundamental", 0.0)
        effective_weights["technical"] = effective_weights.get("technical", 0.4) + redistrib * 0.65
        effective_weights["risk_safety"] = effective_weights.get("risk_safety", 0.15) + redistrib * 0.35
    if not news_summary or (news_summary.get("count", 0) or 0) == 0:
        redistrib = effective_weights.pop("news", 0.0)
        effective_weights["technical"] = effective_weights.get("technical", 0.4) + redistrib * 0.6
        effective_weights["risk_safety"] = effective_weights.get("risk_safety", 0.15) + redistrib * 0.4

    weight_sum = sum(effective_weights.values()) or 1.0
    composite = (
        technical_score * (effective_weights.get("technical", 0.0) / weight_sum)
        + f_score * (effective_weights.get("fundamental", 0.0) / weight_sum)
        + n_score * (effective_weights.get("news", 0.0) / weight_sum)
        + safety_score * (effective_weights.get("risk_safety", 0.0) / weight_sum)
    )
    return {
        "composite_research_score": round(composite, 2),
        "risk_score": r_score,
        "components": {
            "technical": round(technical_score, 2),
            "fundamental": f_score,
            "news": n_score,
            "risk_safety": round(safety_score, 2),
        },
        "weights": w,
        "effective_weights": {k: round(v / weight_sum, 3) for k, v in effective_weights.items()},
        "methodology": (
            "Adaptive weighted composite of technical, fundamental, news, and risk-safety analytics "
            "(unavailable feeds are redistributed automatically instead of biasing scores toward 50). "
            "Not a guaranteed probability of profit."
        ),
    }
