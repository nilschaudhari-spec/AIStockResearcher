"""Risk management and derivatives analytics API routes."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.risk import OptionChainRequest, OptionGreeksRequest, TradeRiskRequest
from app.services.risk_service import (
    analyze_option_chain_service,
    compute_greeks_service,
    evaluate_trade_risk_service,
)

router = APIRouter(prefix="/risk", tags=["Risk & Derivatives"])


@router.post("/evaluate-trade")
async def evaluate_trade(
    payload: TradeRiskRequest,
    _: User = Depends(get_current_user),
) -> dict:
    return evaluate_trade_risk_service(payload)


@router.post("/derivatives/greeks")
async def compute_greeks(
    payload: OptionGreeksRequest,
    _: User = Depends(get_current_user),
) -> dict:
    return compute_greeks_service(payload)


@router.post("/derivatives/option-chain")
async def analyze_option_chain(
    payload: OptionChainRequest,
    _: User = Depends(get_current_user),
) -> dict:
    return analyze_option_chain_service(payload)
