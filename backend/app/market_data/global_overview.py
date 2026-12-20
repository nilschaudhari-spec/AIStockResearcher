"""Global indices, GIFT Nifty status, all Indian sectors, and live NSE/BSE breadth overview."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.market_data.cache import market_cache
from app.models.instrument import Instrument

_YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json",
}

GLOBAL_INDICES: list[tuple[str, str, str]] = [
    # (Display Name, Yahoo Ticker, Region)
    ("S&P 500", "^GSPC", "US"),
    ("Nasdaq Composite", "^IXIC", "US"),
    ("Dow Jones", "^DJI", "US"),
    ("Russell 2000", "^RUT", "US"),
    ("CBOE VIX", "^VIX", "US"),
    ("FTSE 100", "^FTSE", "Europe"),
    ("DAX (Germany)", "^GDAXI", "Europe"),
    ("CAC 40 (France)", "^FCHI", "Europe"),
    ("Euro Stoxx 50", "^STOXX50E", "Europe"),
    ("Nikkei 225", "^N225", "Asia"),
    ("Hang Seng", "^HSI", "Asia"),
    ("KOSPI", "^KS11", "Asia"),
    ("Shanghai Composite", "000001.SS", "Asia"),
    ("Taiwan Weighted", "^TWII", "Asia"),
    ("Straits Times", "^STI", "Asia"),
    ("ASX 200", "^AXJO", "Asia"),
    ("USD / INR", "INR=X", "Macro"),
    ("US Dollar Index", "DX-Y.NYB", "Macro"),
    ("WTI Crude Oil", "CL=F", "Macro"),
    ("Brent Crude", "BZ=F", "Macro"),
    ("Gold (COMEX)", "GC=F", "Macro"),
    ("Silver (COMEX)", "SI=F", "Macro"),
    ("US 10Y Yield", "^TNX", "Macro"),
]

INDIAN_SECTOR_INDICES: list[tuple[str, str]] = [
    ("Nifty Bank", "^NSEBANK"),
    ("Nifty IT", "^CNXIT"),
    ("Nifty Auto", "^CNXAUTO"),
    ("Nifty Pharma", "^CNXPHARMA"),
    ("Nifty FMCG", "^CNXFMCG"),
    ("Nifty Metal", "^CNXMETAL"),
    ("Nifty Energy", "^CNXENERGY"),
    ("Nifty Realty", "^CNXREALTY"),
    ("Nifty Media", "^CNXMEDIA"),
    ("Nifty PSU Bank", "^CNXPSUBANK"),
    ("Nifty Pvt Bank", "NIFTY_PVT_BANK.NS"),
    ("Nifty Financial Services", "NIFTY_FIN_SERVICE.NS"),
    ("Nifty Infra", "^CNXINFRA"),
    ("Nifty Healthcare", "NIFTY_HEALTHCARE.NS"),
    ("Nifty Oil & Gas", "NIFTY_OIL_AND_GAS.NS"),
    ("Nifty Consumer Durables", "NIFTY_CONSR_DURBL.NS"),
    ("Nifty Commodities", "^CNXCMDT"),
    ("Nifty MNC", "^CNXMNC"),
    ("Nifty Consumption", "^CNXCONSUM"),
    ("Nifty Services Sector", "^CNXSERVICE"),
    ("Nifty Midcap 100", "NIFTY_MIDCAP_100.NS"),
    ("Nifty Smallcap", "^CNXSC"),
    ("Nifty 500", "^CRSLDX"),
]

NSE_BREADTH_BASKET: list[str] = [
    "RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "ICICIBANK.NS", "INFY.NS",
    "BHARTIARTL.NS", "SBIN.NS", "ITC.NS", "LT.NS", "KOTAKBANK.NS",
    "HINDUNILVR.NS", "AXISBANK.NS", "BAJFINANCE.NS", "ASIANPAINT.NS", "MARUTI.NS",
    "SUNPHARMA.NS", "TITAN.NS", "ULTRACEMCO.NS", "NTPC.NS", "POWERGRID.NS",
    "HCLTECH.NS", "WIPRO.NS", "TECHM.NS", "M&M.NS", "BAJAJ-AUTO.NS",
    "EICHERMOT.NS", "TATASTEEL.NS", "JSWSTEEL.NS", "HINDALCO.NS", "COALINDIA.NS",
    "ONGC.NS", "GRASIM.NS", "DRREDDY.NS", "CIPLA.NS", "DIVISLAB.NS",
    "APOLLOHOSP.NS", "ADANIPORTS.NS", "ADANIENT.NS", "NESTLEIND.NS", "TRENT.NS",
    "INDUSINDBK.NS", "BAJAJFINSV.NS", "TATACONSUM.NS", "HEROMOTOCO.NS", "BRITANNIA.NS",
    "BPCL.NS", "SHRIRAMFIN.NS", "SBILIFE.NS", "HDFCLIFE.NS", "BEL.NS",
]

BSE_BREADTH_BASKET: list[str] = [
    "RELIANCE.BO", "TCS.BO", "HDFCBANK.BO", "ICICIBANK.BO", "INFY.BO",
    "BHARTIARTL.BO", "SBIN.BO", "ITC.BO", "LT.BO", "KOTAKBANK.BO",
    "HINDUNILVR.BO", "AXISBANK.BO", "BAJFINANCE.BO", "ASIANPAINT.BO", "MARUTI.BO",
    "SUNPHARMA.BO", "TITAN.BO", "ULTRACEMCO.BO", "NTPC.BO", "POWERGRID.BO",
    "HCLTECH.BO", "M&M.BO", "TATASTEEL.BO", "JSWSTEEL.BO", "INDUSINDBK.BO",
    "BAJAJFINSV.BO", "NESTLEIND.BO", "TECHM.BO", "ADANIPORTS.BO", "WIPRO.BO",
]
# Deduplicate BSE basket preserving order
BSE_BREADTH_BASKET = list(dict.fromkeys(BSE_BREADTH_BASKET))


def _compute_daily_quote(result: dict[str, Any]) -> tuple[float, float, float, str] | None:
    """Extract (last_price, prev_close, 1d_change_pct, iso_ts) accurately from Yahoo chart data."""
    meta = result.get("meta") or {}
    closes_raw = (((result.get("indicators") or {}).get("quote") or [{}])[0]).get("close") or []
    closes = [float(c) for c in closes_raw if c is not None]
    last_price = meta.get("regularMarketPrice")
    if last_price is None:
        if not closes:
            return None
        last_price = closes[-1]
    last_price = float(last_price)

    # Use penultimate trading day's close for true 1-day change %
    if len(closes) >= 2:
        prev_close = closes[-2]
        # Guard against Yahoo appending duplicate live bar identical to previous close
        if abs(prev_close - last_price) < 1e-9 and len(closes) >= 3:
            prev_close = closes[-3]
    else:
        prev_close = float(meta.get("previousClose") or meta.get("chartPreviousClose") or last_price)

    change_pct = ((last_price - prev_close) / prev_close * 100.0) if prev_close else 0.0
    ts_val = meta.get("regularMarketTime")
    ts_iso = (
        datetime.fromtimestamp(int(ts_val), tz=timezone.utc).isoformat()
        if ts_val
        else datetime.now(timezone.utc).isoformat()
    )
    return round(last_price, 2), round(prev_close, 2), round(change_pct, 2), ts_iso


async def _fetch_one(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    ticker: str,
) -> tuple[str, tuple[float, float, float, str] | None]:
    async with sem:
        try:
            resp = await client.get(
                _YAHOO_CHART_URL.format(ticker=ticker),
                params={"interval": "1d", "range": "5d"},
            )
            if resp.status_code != 200:
                return ticker, None
            results = ((resp.json().get("chart") or {}).get("result")) or []
            if not results:
                return ticker, None
            return ticker, _compute_daily_quote(results[0])
        except Exception:
            return ticker, None


def _summarize_breadth(
    exchange: str,
    basket_label: str,
    changes: list[float],
    total_listed_db: int,
) -> dict[str, Any]:
    advances = sum(1 for c in changes if c > 0.05)
    declines = sum(1 for c in changes if c < -0.05)
    unchanged = max(0, len(changes) - advances - declines)
    sampled = len(changes)
    ad_ratio = round(advances / max(1, declines), 2) if sampled else 1.0
    adv_pct = round((advances / sampled) * 100.0, 2) if sampled else 0.0
    return {
        "exchange": exchange,
        "basket_label": basket_label,
        "advances": advances,
        "declines": declines,
        "unchanged": unchanged,
        "sampled_count": sampled,
        "total_listed_db": total_listed_db,
        "ad_ratio": ad_ratio,
        "advance_pct": adv_pct,
    }


async def _get_db_exchange_counts(db: AsyncSession) -> dict[str, int]:
    rows = (
        await db.execute(
            select(Instrument.exchange, func.count(Instrument.id)).group_by(Instrument.exchange)
        )
    ).all()
    return {str(ex): int(cnt) for ex, cnt in rows}


async def fetch_market_overview(db: AsyncSession, force_refresh: bool = False) -> dict[str, Any]:
    """Fetch cached real-time global indices, GIFT Nifty status, all sectors, and NSE/BSE breadth."""
    cache_key = "dashboard:global_overview:v1"
    if not force_refresh:
        cached = await market_cache.get(cache_key)
        if cached:
            return cached

    db_counts = await _get_db_exchange_counts(db)
    settings = get_settings()
    now_iso = datetime.now(timezone.utc).isoformat()

    if not (settings.live_public_feed_enabled and settings.app_env != "test"):
        return {
            "updated_at": now_iso,
            "provider": "disabled_in_test",
            "gift_nifty": {
                "name": "GIFT Nifty",
                "symbol": "GIFTNIFTY",
                "status": "unavailable",
                "last_price": None,
                "change_pct": None,
                "message": "Live public feeds disabled in test mode.",
                "reference_nifty": None,
                "india_vix": None,
            },
            "global_indices": [],
            "all_sectors": [],
            "breadth": {
                "nse": _summarize_breadth("NSE", "Offline / Test Mode", [], db_counts.get("NSE", 0)),
                "bse": _summarize_breadth("BSE", "Offline / Test Mode", [], db_counts.get("BSE", 0)),
            },
        }

    all_tickers = list(
        dict.fromkeys(
            ["^NSEI", "^BSESN", "^INDIAVIX"]
            + [t for _, t, _ in GLOBAL_INDICES]
            + [t for _, t in INDIAN_SECTOR_INDICES]
            + NSE_BREADTH_BASKET
            + BSE_BREADTH_BASKET
        )
    )

    sem = asyncio.Semaphore(14)
    async with httpx.AsyncClient(headers=_HEADERS, timeout=10.0, follow_redirects=True) as client:
        pairs = await asyncio.gather(*[_fetch_one(client, sem, t) for t in all_tickers])
    quotes: dict[str, tuple[float, float, float, str]] = {t: q for t, q in pairs if q is not None}

    global_list = []
    for name, ticker, region in GLOBAL_INDICES:
        q = quotes.get(ticker)
        if not q:
            continue
        global_list.append(
            {
                "name": name,
                "ticker": ticker,
                "region": region,
                "last_price": q[0],
                "prev_close": q[1],
                "change_pct": q[2],
                "timestamp": q[3],
                "provider": "yahoo_finance",
            }
        )

    sectors_list = []
    for name, ticker in INDIAN_SECTOR_INDICES:
        q = quotes.get(ticker)
        if not q:
            continue
        sectors_list.append(
            {
                "sector": name,
                "ticker": ticker,
                "last_price": q[0],
                "prev_close": q[1],
                "change_pct": q[2],
                "timestamp": q[3],
                "provider": "yahoo_finance",
            }
        )
    sectors_list.sort(key=lambda x: x["change_pct"], reverse=True)

    nse_changes = [quotes[t][2] for t in NSE_BREADTH_BASKET if t in quotes]
    bse_changes = [quotes[t][2] for t in BSE_BREADTH_BASKET if t in quotes]

    nifty_q = quotes.get("^NSEI")
    sensex_q = quotes.get("^BSESN")
    vix_q = quotes.get("^INDIAVIX")

    payload = {
        "updated_at": now_iso,
        "provider": "yahoo_finance",
        "gift_nifty": {
            "name": "GIFT Nifty",
            "symbol": "GIFTNIFTY",
            "status": "requires_licensed_feed",
            "last_price": None,
            "change_pct": None,
            "message": (
                "No free direct live GIFT Nifty futures feed is publicly available "
                "(requires NSE IX / licensed broker feed). Live Nifty 50 spot, Sensex, "
                "India VIX, and Asian/US index cues are shown for reference."
            ),
            "reference_nifty": (
                {"last_price": nifty_q[0], "change_pct": nifty_q[2], "timestamp": nifty_q[3]}
                if nifty_q
                else None
            ),
            "reference_sensex": (
                {"last_price": sensex_q[0], "change_pct": sensex_q[2], "timestamp": sensex_q[3]}
                if sensex_q
                else None
            ),
            "india_vix": (
                {"last_price": vix_q[0], "change_pct": vix_q[2], "timestamp": vix_q[3]}
                if vix_q
                else None
            ),
        },
        "global_indices": global_list,
        "all_sectors": sectors_list,
        "breadth": {
            "nse": _summarize_breadth(
                "NSE",
                "Nifty 50 live constituents",
                nse_changes,
                db_counts.get("NSE", 0),
            ),
            "bse": _summarize_breadth(
                "BSE",
                "Sensex 30 live constituents",
                bse_changes,
                db_counts.get("BSE", 0),
            ),
        },
    }

    await market_cache.set(cache_key, payload, ttl_seconds=60)
    return payload
