"""Market scanner execution engine."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.market_data.historical import load_candles
from app.models.candle import Candle
from app.models.instrument import Instrument
from app.patterns.breakout.base import volume_ratio
from app.scanner.filters import matches_instrument_filters, matches_metric_filters
from app.scanner.profiles import DEFAULT_SCAN_PROFILES, ScannerFilterSpec
from app.scanner.ranking import rank_and_paginate
from app.scanner.rules import evaluate_triggers_and_evidence
from app.schemas.scanner import ScannerResultItem, ScannerRunRequest, ScannerRunResponse
from app.services.instrument_service import ensure_default_instruments
from app.services.pattern_service import detect_patterns_from_bars
from app.services.technical_service import analyze_technical_bars
from app.utils.math_utils import clamp, pct_change


def _compute_trade_plan(
    price: float,
    atr: float | None,
    rsi: float | None,
    trend: str,
    technical_score: float,
    research_score: float,
    recent_low: float,
    recent_high: float,
    rel_vol: float,
) -> dict:
    """Derive deterministic Buy / Hold / Sell bias with Entry, Exit/Target, and Stop-Loss."""
    unit_atr = atr if (atr and atr > 0) else max(price * 0.018, 0.5)
    entry = round(price, 2)
    rsi_val = rsi if rsi is not None else 50.0

    is_buy = (trend == "bullish" or research_score >= 60.0) and technical_score >= 54.0 and rsi_val <= 76.0
    is_sell = (trend == "bearish" or research_score <= 40.0) and technical_score <= 46.0 and rsi_val >= 24.0

    if is_buy:
        recommendation = "BUY"
        entry_low = round(max(0.05, entry - unit_atr * 0.25), 2)
        entry_high = round(entry + unit_atr * 0.15, 2)
        sl_atr = entry - unit_atr * 1.5
        sl_sup = recent_low * 0.995 if recent_low > 0 else sl_atr
        stop_loss = round(max(0.05, min(entry * 0.985, max(sl_atr, sl_sup) if sl_sup < entry else sl_atr)), 2)
        risk = max(0.05, entry - stop_loss)
        target_price = round(entry + max(risk * 2.0, unit_atr * 3.0), 2)
        reason = (
            f"Bullish bias (score {round(research_score, 1)}, RSI {round(rsi_val, 1)}, "
            f"rel vol {rel_vol}x). Watch entry near ₹{entry_low:,.2f}–₹{entry_high:,.2f}."
        )
    elif is_sell:
        recommendation = "SELL"
        entry_low = round(max(0.05, entry - unit_atr * 0.15), 2)
        entry_high = round(entry + unit_atr * 0.25, 2)
        sl_atr = entry + unit_atr * 1.5
        sl_res = recent_high * 1.005 if recent_high > 0 else sl_atr
        stop_loss = round(max(entry * 1.015, min(sl_atr, sl_res) if sl_res > entry else sl_atr), 2)
        risk = max(0.05, stop_loss - entry)
        target_price = round(max(0.05, entry - max(risk * 2.0, unit_atr * 3.0)), 2)
        reason = (
            f"Bearish bias (score {round(research_score, 1)}, RSI {round(rsi_val, 1)}, "
            f"rel vol {rel_vol}x). Downside risk remains active below stop-loss."
        )
    else:
        recommendation = "HOLD"
        entry_low = round(max(0.05, entry - unit_atr * 0.3), 2)
        entry_high = round(entry + unit_atr * 0.3, 2)
        stop_loss = round(max(0.05, entry - unit_atr * 1.5), 2)
        risk = max(0.05, entry - stop_loss)
        target_price = round(entry + max(risk * 1.8, unit_atr * 2.5), 2)
        reason = (
            f"Mixed / sideways setup (score {round(research_score, 1)}, RSI {round(rsi_val, 1)}). "
            f"Wait for a clear break above ₹{round(recent_high, 2):,.2f} or below ₹{round(recent_low, 2):,.2f}."
        )

    risk_dist = abs(entry - stop_loss)
    reward_dist = abs(target_price - entry)
    rr = round(reward_dist / max(0.01, risk_dist), 2)

    return {
        "recommendation": recommendation,
        "entry_price": entry,
        "entry_zone": f"₹{entry_low:,.2f} – ₹{entry_high:,.2f}",
        "target_price": target_price,
        "stop_loss": stop_loss,
        "risk_reward_ratio": rr,
        "signal_reason": reason,
    }


async def execute_scan(db: AsyncSession, req: ScannerRunRequest) -> ScannerRunResponse:
    spec: ScannerFilterSpec = req.filters
    if req.profile_id and req.profile_id in DEFAULT_SCAN_PROFILES:
        spec = DEFAULT_SCAN_PROFILES[req.profile_id].filters

    await ensure_default_instruments(db)
    # Query only instruments that have stored candles so full 7,000+ NSE/BSE catalog scans stay fast
    inst_with_candles = select(Candle.instrument_id).distinct()
    instruments = list(
        (
            await db.execute(
                select(Instrument).where(
                    Instrument.is_active.is_(True),
                    Instrument.id.in_(inst_with_candles),
                )
            )
        )
        .scalars()
        .all()
    )
    matched: list[ScannerResultItem] = []

    for inst in instruments:
        if not matches_instrument_filters(inst, spec):
            continue
        bars = await load_candles(db, inst, timeframe=spec.timeframe, limit=150)
        if len(bars) < 5:
            continue

        tech = analyze_technical_bars(inst.canonical_symbol, spec.timeframe, bars, include_series=False)
        patterns = detect_patterns_from_bars(inst.canonical_symbol, spec.timeframe, bars)
        rel_vol = round(volume_ratio(bars, lookback=20), 2)
        last_bar = bars[-1]
        prev_close = bars[-2].close if len(bars) >= 2 else last_bar.open
        chg_pct = round(pct_change(prev_close, last_bar.close), 2)

        if not matches_metric_filters(spec, last_bar.close, last_bar.volume, rel_vol, tech, patterns):
            continue

        top_pattern = (
            patterns.breakouts[0].pattern_name
            if patterns.breakouts
            else (
                patterns.chart_patterns[0].pattern_name
                if patterns.chart_patterns
                else (
                    patterns.candlestick_patterns[-1].pattern_name
                    if patterns.candlestick_patterns
                    else "None"
                )
            )
        )
        trigger, evidence = evaluate_triggers_and_evidence(tech, patterns, rel_vol)

        # Preliminary deterministic research & risk scores
        research_score = round(clamp(tech.technical_score * 0.65 + patterns.pattern_score * 0.35, 0.0, 100.0), 2)
        atr_pct = ((tech.indicators.atr_14 or 0.0) / max(1.0, last_bar.close)) * 100.0
        risk_score = round(clamp(25.0 + atr_pct * 10.0, 5.0, 95.0), 2)
        regime = "trending" if (tech.indicators.adx_14 or 0.0) >= 25.0 else "range_bound"

        lookback = bars[-20:] if len(bars) >= 20 else bars
        recent_low = min(b.low for b in lookback)
        recent_high = max(b.high for b in lookback)
        plan = _compute_trade_plan(
            price=last_bar.close,
            atr=tech.indicators.atr_14,
            rsi=tech.indicators.rsi_14,
            trend=tech.trend,
            technical_score=tech.technical_score,
            research_score=research_score,
            recent_low=recent_low,
            recent_high=recent_high,
            rel_vol=rel_vol,
        )

        matched.append(
            ScannerResultItem(
                instrument_id=inst.id,
                canonical_symbol=inst.canonical_symbol,
                symbol=inst.symbol,
                name=inst.name,
                exchange=inst.exchange,
                instrument_type=inst.instrument_type,
                sector=inst.sector,
                price=last_bar.close,
                change_pct=chg_pct,
                volume=last_bar.volume,
                relative_volume=rel_vol,
                trend=tech.trend,
                technical_score=tech.technical_score,
                pattern=top_pattern,
                market_regime=regime,
                research_score=research_score,
                risk_score=risk_score,
                trigger=trigger,
                evidence=evidence,
                timestamp=last_bar.timestamp,
                **plan,
            )
        )

    paged, total = rank_and_paginate(matched, req.sort_by, req.sort_desc, req.page, req.page_size)
    return ScannerRunResponse(
        total=total,
        page=req.page,
        page_size=req.page_size,
        timeframe=spec.timeframe,
        results=paged,
    )
