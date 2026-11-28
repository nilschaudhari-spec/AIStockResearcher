"""Historical OHLCV ingestion and query with idempotent deduplication."""

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.market_data.base import CandleBar
from app.market_data.normalization import normalize_candle_series, resample_candles
from app.market_data.validation import DataQualityReport, validate_candles
from app.models.candle import Candle
from app.models.instrument import Instrument


async def ingest_candles(
    db: AsyncSession,
    instrument: Instrument,
    timeframe: str,
    bars: list[CandleBar],
) -> tuple[int, DataQualityReport]:
    """Validate and idempotently ingest OHLCV candles into the database."""
    normalized = normalize_candle_series(bars)
    report = validate_candles(normalized)
    if not report.valid:
        return 0, report

    existing_ts_rows = await db.execute(
        select(Candle.timestamp).where(
            Candle.instrument_id == instrument.id,
            Candle.timeframe == timeframe,
        )
    )
    existing_ts = {
        ts if ts.tzinfo else ts.replace(tzinfo=timezone.utc)
        for ts in existing_ts_rows.scalars().all()
    }

    inserted = 0
    for bar in normalized:
        if bar.timestamp in existing_ts:
            continue
        db.add(
            Candle(
                instrument_id=instrument.id,
                timeframe=timeframe,
                timestamp=bar.timestamp,
                open=bar.open,
                high=bar.high,
                low=bar.low,
                close=bar.close,
                volume=bar.volume,
                open_interest=bar.open_interest,
                provider=bar.provider,
            )
        )
        existing_ts.add(bar.timestamp)
        inserted += 1

    if inserted:
        await db.commit()
    return inserted, report


async def load_candles(
    db: AsyncSession,
    instrument: Instrument,
    timeframe: str = "1D",
    limit: int = 250,
) -> list[CandleBar]:
    """Load candles from DB for exact timeframe or resample from available 1D/1m bars."""
    rows = (
        await db.execute(
            select(Candle)
            .where(Candle.instrument_id == instrument.id, Candle.timeframe == timeframe)
            .order_by(Candle.timestamp.desc())
            .limit(limit)
        )
    ).scalars().all()

    if rows:
        bars = [
            CandleBar(
                timestamp=r.timestamp if r.timestamp.tzinfo else r.timestamp.replace(tzinfo=timezone.utc),
                open=r.open,
                high=r.high,
                low=r.low,
                close=r.close,
                volume=r.volume,
                open_interest=r.open_interest,
                provider=r.provider,
            )
            for r in reversed(rows)
        ]
        return bars

    # Fallback: check 1D or 1m stored candles and resample if possible
    for base_tf in ("1m", "5m", "15m", "1h", "1D"):
        if base_tf == timeframe:
            continue
        base_rows = (
            await db.execute(
                select(Candle)
                .where(Candle.instrument_id == instrument.id, Candle.timeframe == base_tf)
                .order_by(Candle.timestamp.asc())
            )
        ).scalars().all()
        if base_rows:
            base_bars = [
                CandleBar(
                    timestamp=r.timestamp if r.timestamp.tzinfo else r.timestamp.replace(tzinfo=timezone.utc),
                    open=r.open,
                    high=r.high,
                    low=r.low,
                    close=r.close,
                    volume=r.volume,
                    open_interest=r.open_interest,
                    provider=r.provider,
                )
                for r in base_rows
            ]
            try:
                resampled = resample_candles(base_bars, timeframe)
                return resampled[-limit:]
            except ValueError:
                return base_bars[-limit:]
    return []
