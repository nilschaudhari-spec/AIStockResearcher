"""Quote snapshot retrieval with explicit freshness and delayed-data honesty."""

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.market_data.base import DataFreshness, QuoteSnapshot
from app.market_data.cache import market_cache
from app.market_data.historical import load_candles
from app.market_data.registry import get_provider_registry
from app.models.instrument import Instrument


async def get_quote_with_freshness(
    db: AsyncSession,
    instrument: Instrument,
    provider_name: str | None = None,
) -> QuoteSnapshot | None:
    """Return quote from configured provider or latest stored historical candle."""
    cache_key = f"quote:{instrument.canonical_symbol}"
    cached = await market_cache.get(cache_key)
    if cached:
        return QuoteSnapshot(**cached)

    registry = get_provider_registry()
    if provider_name:
        provider = registry.get(provider_name)
        if provider and provider.is_configured():
            try:
                quote = await provider.get_quote(instrument.canonical_symbol)
                await market_cache.set(cache_key, quote.model_dump(), ttl_seconds=15)
                return quote
            except Exception:
                pass

    bars = await load_candles(db, instrument, timeframe="1D", limit=2)
    if not bars:
        return None

    latest = bars[-1]
    prev_close = bars[-2].close if len(bars) >= 2 else latest.open
    change = round(latest.close - prev_close, 4)
    change_pct = round((change / prev_close) * 100.0, 2) if prev_close else 0.0
    now = datetime.now(timezone.utc)
    delay = max(0, int((now - latest.timestamp).total_seconds()))

    snapshot = QuoteSnapshot(
        canonical_symbol=instrument.canonical_symbol,
        last_price=latest.close,
        prev_close=prev_close,
        change=change,
        change_pct=change_pct,
        volume=latest.volume,
        freshness=DataFreshness(
            provider=latest.provider,
            timestamp=latest.timestamp,
            is_delayed=True,
            delay_seconds=delay,
            quality_score=100.0,
            status="historical" if delay > 900 else "delayed",
            last_successful_update=latest.timestamp,
        ),
    )
    await market_cache.set(cache_key, snapshot.model_dump(), ttl_seconds=15)
    return snapshot
