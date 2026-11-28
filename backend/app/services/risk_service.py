"""Risk and derivatives service wrappers."""

from app.derivatives.greeks import calculate_option_greeks
from app.derivatives.options_chain import build_option_chain_summary
from app.risk.risk_engine import evaluate_trade_risk
from app.schemas.risk import OptionChainRequest, OptionGreeksRequest, TradeRiskRequest


def evaluate_trade_risk_service(payload: TradeRiskRequest) -> dict:
    return evaluate_trade_risk(
        canonical_symbol=payload.canonical_symbol,
        entry_price=payload.entry_price,
        stop_loss=payload.stop_loss,
        target_price=payload.target_price,
        capital=payload.capital,
        atr=payload.atr,
        avg_volume=payload.avg_volume,
        lot_size=payload.lot_size,
        limits=payload.limits,
        event_risk_flag=payload.event_risk_flag,
    )


def compute_greeks_service(payload: OptionGreeksRequest) -> dict:
    return calculate_option_greeks(
        spot=payload.spot,
        strike=payload.strike,
        time_to_expiry_years=payload.days_to_expiry / 365.0,
        rate=payload.rate,
        iv=payload.iv,
        option_type=payload.option_type,
    )


def analyze_option_chain_service(payload: OptionChainRequest) -> dict:
    return build_option_chain_summary(
        spot=payload.spot,
        strikes=payload.strikes,
        days_to_expiry=payload.days_to_expiry,
    )
