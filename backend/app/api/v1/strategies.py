"""Strategy CRUD and predefined Indian-market strategy template routes."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_permission
from app.database.session import get_db
from app.models.user import User
from app.schemas.backtest import StrategyCreate, StrategyOut
from app.services.backtesting_service import create_strategy, list_strategies

router = APIRouter(prefix="/strategies", tags=["Strategies"])

PREDEFINED_STRATEGIES: list[dict] = [
    {
        "id": "preset-ema-trend-swing",
        "name": "Nifty EMA 9/21 Trend Crossover",
        "category": "swing",
        "description": "Buys when short-term trend (9 EMA) crosses above medium-term trend (21 EMA) with healthy momentum (RSI >= 50). Best for trending NSE/BSE large caps.",
        "best_regime": "trending_bullish",
        "parameters": {"fast_ema": 9, "slow_ema": 21, "rsi_entry_min": 50, "stop_loss_pct": 3.5, "target_pct": 7.5},
        "rules": {"entry": "9 EMA > 21 EMA and RSI >= 50", "exit": "Stop loss, target, or 9 EMA < 21 EMA"},
    },
    {
        "id": "preset-golden-cross-positional",
        "name": "Golden Cross Positional (50/200 EMA)",
        "category": "positional",
        "description": "Classic long-term trend-following strategy capturing multi-month rallies while filtering out daily noise.",
        "best_regime": "trending_bullish",
        "parameters": {"fast_ema": 50, "slow_ema": 200, "rsi_entry_min": 45, "stop_loss_pct": 6.0, "target_pct": 18.0},
        "rules": {"entry": "50 EMA > 200 EMA", "exit": "6% stop, 18% target, or Death Cross"},
    },
    {
        "id": "preset-rsi-mean-reversion",
        "name": "RSI Momentum Pullback Swing",
        "category": "swing",
        "description": "Enters liquid stocks on mild trend pullbacks when buyers step back in, aiming for quick 2:1 reward-to-risk rebounds.",
        "best_regime": "sideways_consolidation",
        "parameters": {"fast_ema": 12, "slow_ema": 26, "rsi_entry_min": 40, "rsi_exit_max": 72, "stop_loss_pct": 3.0, "target_pct": 6.0},
        "rules": {"entry": "12 EMA > 26 EMA with RSI >= 40", "exit": "RSI >= 72, target 6%, or stop 3%"},
    },
    {
        "id": "preset-intraday-fast-momentum",
        "name": "Fast Intraday Momentum (5/13 EMA)",
        "category": "intraday",
        "description": "Responsive intraday setup designed for high-volume Nifty 50 / BankNifty stocks with tight risk limits.",
        "best_regime": "high_volatility",
        "parameters": {"fast_ema": 5, "slow_ema": 13, "rsi_entry_min": 55, "stop_loss_pct": 1.5, "target_pct": 3.5},
        "rules": {"entry": "5 EMA > 13 EMA and RSI >= 55", "exit": "Tight 1.5% stop or 3.5% target"},
    },
    {
        "id": "preset-supertrend-breakout",
        "name": "Trend Breakout with Trailing Stop",
        "category": "swing",
        "description": "Captures sustained breakouts using a dynamic trailing stop-loss to protect profits as the stock rises.",
        "best_regime": "trending_bullish",
        "parameters": {"fast_ema": 10, "slow_ema": 30, "rsi_entry_min": 52, "stop_loss_pct": 4.0, "target_pct": 12.0, "trailing_stop_pct": 3.5},
        "rules": {"entry": "10 EMA > 30 EMA and RSI >= 52", "exit": "3.5% trailing stop or 12% target"},
    },
    {
        "id": "preset-conservative-quality",
        "name": "Conservative Quality Compounder",
        "category": "positional",
        "description": "Low-turnover positional rules prioritizing capital protection, low risk-per-trade (1%), and steady compounding.",
        "best_regime": "trending_bullish",
        "parameters": {"fast_ema": 20, "slow_ema": 50, "rsi_entry_min": 48, "stop_loss_pct": 4.5, "target_pct": 13.5, "risk_per_trade_pct": 1.0},
        "rules": {"entry": "20 EMA > 50 EMA, 1% risk per trade", "exit": "3:1 R:R target or 4.5% stop"},
    },
    {
        "id": "preset-dividend-buy-hold",
        "name": "Long-Term Buy & Hold (Corporate Action Aware)",
        "category": "positional",
        "description": "Holds the stock through Bonus, Split, Rights Issues, and Dividends to evaluate true total shareholder return.",
        "best_regime": "all",
        "parameters": {"entry_mode": "buy_and_hold", "buy_and_hold_alloc_pct": 0.9, "fast_ema": 20, "slow_ema": 50, "stop_loss_pct": 25.0, "target_pct": 100.0},
        "rules": {"entry": "Initial buy at start date", "exit": "Hold across all corporate actions"},
    },
    {
        "id": "preset-commodity-swing",
        "name": "MCX Commodity Trend Swing",
        "category": "swing",
        "description": "Tuned for Gold, Silver, and Crude Oil swings with wider ATR-tolerant stop-loss and futures rollover cost awareness.",
        "best_regime": "trending_bullish",
        "parameters": {"fast_ema": 10, "slow_ema": 25, "rsi_entry_min": 50, "stop_loss_pct": 4.0, "target_pct": 10.0, "futures_rollover_bars": 22},
        "rules": {"entry": "10 EMA > 25 EMA", "exit": "10% target, 4% stop, 22-bar rollover"},
    },
]


@router.get("/presets")
async def get_predefined_strategies(_: User = Depends(get_current_user)) -> list[dict]:
    """Return built-in, ready-to-use strategy templates for NSE, BSE & MCX."""
    return PREDEFINED_STRATEGIES


@router.post("", response_model=StrategyOut, status_code=status.HTTP_201_CREATED)
async def add_strategy(
    payload: StrategyCreate,
    current_user: User = Depends(require_permission("backtest:run")),
    db: AsyncSession = Depends(get_db),
) -> object:
    return await create_strategy(db, current_user.id, payload)


@router.get("", response_model=list[StrategyOut])
async def get_strategies(
    current_user: User = Depends(require_permission("backtest:run")),
    db: AsyncSession = Depends(get_db),
) -> list:
    return await list_strategies(db, current_user.id)
