"""News intelligence service for ingestion, live RSS sync, deduplication, and querying."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.news import NewsArticle
from app.news_intelligence.impact import build_plain_english_impact, detect_contradictory_news
from app.news_intelligence.ingestion import NewsProviderAdapter, process_raw_news
from app.news_intelligence.normalization import RawNewsItem
from app.news_intelligence.rss_fetcher import fetch_live_indian_market_rss
from app.schemas.news import NewsArticleOut, NewsImpactDetails

_LAST_AUTO_SYNC_AT: datetime | None = None


async def ingest_news_items(db: AsyncSession, items: list[RawNewsItem]) -> dict:
    existing_hashes = set((await db.execute(select(NewsArticle.content_hash))).scalars().all())
    inserted = 0
    deduplicated = 0
    for raw in items:
        processed = process_raw_news(raw)
        if processed["content_hash"] in existing_hashes:
            deduplicated += 1
            continue
        db.add(NewsArticle(**processed))
        existing_hashes.add(processed["content_hash"])
        inserted += 1
    if inserted:
        await db.commit()
    return {"inserted": inserted, "deduplicated": deduplicated, "provider_status": NewsProviderAdapter().status()}


async def sync_live_rss_news(db: AsyncSession, max_per_feed: int = 12) -> dict:
    """Fetch real headlines from public Indian financial RSS feeds and ingest them."""
    global _LAST_AUTO_SYNC_AT
    items, feeds_ok = await fetch_live_indian_market_rss(max_per_feed=max_per_feed)
    result = await ingest_news_items(db, items) if items else {
        "inserted": 0,
        "deduplicated": 0,
        "provider_status": NewsProviderAdapter().status(),
    }
    _LAST_AUTO_SYNC_AT = datetime.now(timezone.utc)
    result["fetched"] = len(items)
    result["feeds_ok"] = feeds_ok
    return result


async def query_news(
    db: AsyncSession,
    symbol: str | None = None,
    sector: str | None = None,
    limit: int = 50,
) -> dict:
    # Auto-sync live Indian market RSS if DB is sparse or hasn't synced recently (non-test only)
    settings = get_settings()
    if settings.app_env != "test":
        now = datetime.now(timezone.utc)
        stale = _LAST_AUTO_SYNC_AT is None or (now - _LAST_AUTO_SYNC_AT) > timedelta(minutes=20)
        if stale:
            try:
                await sync_live_rss_news(db, max_per_feed=10)
            except Exception:
                pass

    rows = (
        await db.execute(select(NewsArticle).order_by(NewsArticle.published_at.desc()).limit(limit * 3))
    ).scalars().all()
    filtered = []
    for art in rows:
        if symbol and symbol.upper() not in [s.upper() for s in (art.symbols or [])]:
            continue
        if sector and sector.lower() not in [s.lower() for s in (art.sectors or [])]:
            continue
        filtered.append(art)
        if len(filtered) >= limit:
            break

    sentiments = [a.sentiment_label for a in filtered]
    avg_sentiment = round(sum(a.sentiment_score for a in filtered) / len(filtered), 3) if filtered else 0.0
    enriched: list[NewsArticleOut] = []
    for art in filtered:
        details = build_plain_english_impact(
            title=art.title,
            summary=art.summary,
            event_type=art.event_type,
            sentiment_label=art.sentiment_label,
            sentiment_score=art.sentiment_score,
            impact_score=art.impact_score,
            symbols=list(art.symbols or []),
            sectors=list(art.sectors or []),
        )
        out = NewsArticleOut.model_validate(art)
        out.impact_details = NewsImpactDetails.model_validate(details)
        enriched.append(out)

    return {
        "count": len(enriched),
        "avg_sentiment_score": avg_sentiment,
        "contradictory_news": detect_contradictory_news(sentiments),
        "provider_status": NewsProviderAdapter().status(),
        "articles": enriched,
    }
