"""Public Indian financial market RSS news fetcher (zero API key required)."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import html
import re
import xml.etree.ElementTree as ET

import httpx

from app.core.config import get_settings
from app.news_intelligence.normalization import RawNewsItem

INDIAN_MARKET_RSS_FEEDS: list[tuple[str, str]] = [
    ("Economic Times Markets", "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms"),
    ("Economic Times Stocks", "https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms"),
    ("Livemint Markets", "https://www.livemint.com/rss/markets"),
    ("Business Standard Markets", "https://www.business-standard.com/rss/markets-106.rss"),
    (
        "Google News India Stocks",
        "https://news.google.com/rss/search?q=NSE+BSE+Indian+stock+market+when:2d&hl=en-IN&gl=IN&ceid=IN:en",
    ),
]

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; AgenticAIStockResearcher/1.0)",
    "Accept": "application/rss+xml, application/xml, text/xml, */*",
}


def strip_html(text: str) -> str:
    if not text:
        return ""
    cleaned = html.unescape(_HTML_TAG_RE.sub(" ", text))
    return " ".join(cleaned.split())


def _parse_pub_date(raw_date: str | None) -> datetime:
    if not raw_date:
        return datetime.now(timezone.utc)
    try:
        dt = parsedate_to_datetime(raw_date.strip())
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return datetime.now(timezone.utc)


def parse_rss_xml(xml_bytes: bytes, source_name: str, max_items: int = 15) -> list[RawNewsItem]:
    """Parse standard RSS 2.0 XML into normalized RawNewsItem entries."""
    items: list[RawNewsItem] = []
    root = ET.fromstring(xml_bytes)
    for node in root.findall(".//item")[:max_items]:
        title = strip_html(node.findtext("title") or "")
        if not title:
            continue
        desc = strip_html(node.findtext("description") or "")
        link = (node.findtext("link") or "").strip()
        pub_dt = _parse_pub_date(node.findtext("pubDate"))
        # Google News appends " - Publisher" to title; strip duplicate HTML from description
        if source_name == "Google News India Stocks" and desc == title:
            desc = ""
        items.append(
            RawNewsItem(
                title=title[:480],
                summary=desc[:800],
                source=source_name,
                url=link[:480],
                published_at=pub_dt,
            )
        )
    return items


async def _fetch_feed(
    client: httpx.AsyncClient, source_name: str, url: str, max_items: int
) -> tuple[str, list[RawNewsItem]]:
    try:
        resp = await client.get(url)
        if resp.status_code != 200:
            return source_name, []
        return source_name, parse_rss_xml(resp.content, source_name, max_items=max_items)
    except Exception:
        return source_name, []


async def fetch_live_indian_market_rss(max_per_feed: int = 12) -> tuple[list[RawNewsItem], list[str]]:
    """Concurrently fetch live Indian market news items from public RSS feeds."""
    settings = get_settings()
    if settings.app_env == "test":
        return [], []

    async with httpx.AsyncClient(headers=_HEADERS, timeout=10.0, follow_redirects=True) as client:
        results = await asyncio.gather(
            *[_fetch_feed(client, name, url, max_per_feed) for name, url in INDIAN_MARKET_RSS_FEEDS]
        )

    all_items: list[RawNewsItem] = []
    feeds_ok: list[str] = []
    for name, items in results:
        if items:
            feeds_ok.append(name)
            all_items.extend(items)
    return all_items, feeds_ok
