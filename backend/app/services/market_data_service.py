"""Market data service orchestrating ingestion, validation, caching, and freshness."""

from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.market_data.base import CandleBar, DataFreshness, ProviderHealth, QuoteSnapshot
from app.market_data.historical import ingest_candles, load_candles
from app.market_data.realtime import get_quote_with_freshness
from app.market_data.registry import get_provider_registry
from app.market_data.validation import DataQualityReport, validate_candles
from app.services.instrument_service import ensure_default_instruments, get_instrument_by_symbol


async def get_providers_health() -> list[ProviderHealth]:
    registry = get_provider_registry()
    return await registry.health_summary()


async def ingest_symbol_candles(
    db: AsyncSession,
    canonical_symbol: str,
    timeframe: str,
    bars: list[CandleBar],
) -> tuple[int, DataQualityReport]:
    await ensure_default_instruments(db)
    inst = await get_instrument_by_symbol(db, canonical_symbol)
    return await ingest_candles(db, inst, timeframe, bars)


async def fetch_symbol_candles(
    db: AsyncSession,
    canonical_symbol: str,
    timeframe: str = "1D",
    limit: int = 250,
) -> tuple[list[CandleBar], DataFreshness, DataQualityReport]:
    await ensure_default_instruments(db)
    inst = await get_instrument_by_symbol(db, canonical_symbol)
    bars = await load_candles(db, inst, timeframe=timeframe, limit=limit)
    quality = validate_candles(bars)
    now = datetime.now(timezone.utc)
    if bars:
        last_ts = bars[-1].timestamp
        delay = max(0, int((now - last_ts).total_seconds()))
        freshness = DataFreshness(
            provider=bars[-1].provider,
            timestamp=last_ts,
            is_delayed=True,
            delay_seconds=delay,
            quality_score=quality.quality_score,
            status="historical" if delay > 900 else "delayed",
            last_successful_update=last_ts,
        )
    else:
        freshness = DataFreshness(
            provider="none",
            timestamp=now,
            is_delayed=True,
            delay_seconds=0,
            quality_score=0.0,
            status="unconfigured",
            last_successful_update=now,
        )
    return bars, freshness, quality


async def fetch_symbol_quote(db: AsyncSession, canonical_symbol: str) -> QuoteSnapshot | None:
    await ensure_default_instruments(db)
    inst = await get_instrument_by_symbol(db, canonical_symbol)
    return await get_quote_with_freshness(db, inst)


def generate_sample_ohlcv(
    symbol: str,
    days: int = 120,
    start_price: float = 2500.0,
    provider: str = "local_historical_fixture",
) -> list[CandleBar]:
    """Generate deterministic OHLCV dataset for offline tests and local development."""
    import math

    base_dt = datetime(2026, 7, 1, 9, 15, tzinfo=timezone.utc)
    bars: list[CandleBar] = []
    price = start_price
    for i in range(days):
        wave = math.sin(i * 0.25) * 18.0 + math.cos(i * 0.11) * 10.0
        drift = 2.1
        open_p = round(price, 2)
        close_p = round(max(10.0, price + drift + wave * 0.35), 2)
        high_p = round(max(open_p, close_p) + abs(wave) * 0.4 + 4.0, 2)
        low_p = round(max(1.0, min(open_p, close_p) - abs(wave) * 0.35 - 3.5), 2)
        vol = round(1_200_000 + (i % 7) * 185_000 + abs(wave) * 25_000, 2)
        bars.append(
            CandleBar(
                timestamp=base_dt + timedelta(days=i),
                open=open_p,
                high=high_p,
                low=low_p,
                close=close_p,
                volume=vol,
                provider=provider,
            )
        )
        price = close_p
    return bars
