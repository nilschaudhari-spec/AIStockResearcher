"""News impact, recency scoring, contradictory-news detection, and plain-English explanations."""

from datetime import datetime, timezone

from app.news_intelligence.entity_extraction import SYMBOL_ALIAS_MAP, friendly_stock_name

_SYMBOL_SECTOR: dict[str, str] = {canon: sector for canon, sector in SYMBOL_ALIAS_MAP.values()}

_EVENT_EXPLANATIONS: dict[str, dict[str, str]] = {
    "earnings": {
        "positive": "The company appears to have earned more profit or revenue than expected. Stronger earnings usually make buyers more willing to pay a higher price.",
        "negative": "The company's profit, sales, or margins look weaker than expected. Disappointing results often cause short-term selling as investors lower future expectations.",
        "neutral": "Quarterly results or business figures were reported with mixed or unclear cues. Prices often swing both ways until investors digest management commentary.",
        "watch": "Check revenue growth, profit margin trend, and management guidance for the next quarter—plus whether the stock moves with high trading volume.",
        "horizon": "Short to Medium Term (1–12 weeks)",
    },
    "regulatory": {
        "positive": "A regulatory approval or supportive rule removes uncertainty and makes business operations smoother for the affected company or sector.",
        "negative": "A fine, inspection, notice, or stricter rule (from SEBI, RBI, or government) creates extra cost or legal uncertainty. Investors usually stay cautious until it clears.",
        "neutral": "A policy or regulatory update was announced. Its real impact depends on the fine print, compliance cost, and effective date.",
        "watch": "Watch for official company filings clarifying the exact rupee penalty or compliance timeline.",
        "horizon": "Short to Long Term (depends on resolution)",
    },
    "corporate_action": {
        "positive": "Actions like dividends, buybacks, bonuses, or stock splits are generally seen as shareholder-friendly signals of confidence or improved liquidity.",
        "negative": "A corporate restructuring or equity dilution can weigh on share price temporarily until investors see clear value creation.",
        "neutral": "A corporate action was announced (dividend, split, bonus, merger, or demerger). Remember: splits and bonuses change share count and price proportionally—they do not create instant free money.",
        "watch": "Track the record date, ex-date, exact ratio or dividend amount per share, and post-event trading volume.",
        "horizon": "Medium Term (around record/ex-date)",
    },
    "macro": {
        "positive": "A supportive economy signal (like lower interest rates, softer inflation, or falling crude oil prices for India) reduces costs and supports company profits broadly.",
        "negative": "A tougher economic signal (like higher interest rates, rising inflation, or surging crude oil) raises borrowing and input costs, which can pressure stock valuations.",
        "neutral": "A broader economic or global update was released. It typically influences rate-sensitive sectors (Banks, Auto, Realty, IT) before individual stocks settle.",
        "watch": "Watch USD/INR currency movement, India VIX, bond yields, and FII/DII buying/selling activity.",
        "horizon": "Short to Medium Term (market-wide)",
    },
    "order_or_capex": {
        "positive": "Winning a big contract or expanding capacity means more future work and potential sales growth. Investors usually reward visible future income.",
        "negative": "Project delays, cancelled orders, or overly expensive expansion can strain cash flow and reduce expected profits.",
        "neutral": "A business contract or expansion plan was announced. The stock impact depends on order size relative to annual revenue and profit margin.",
        "watch": "Check the contract value vs. yearly sales, execution timeline, and whether debt is rising to fund it.",
        "horizon": "Medium to Long Term (3–18 months)",
    },
    "general": {
        "positive": "The tone of this headline is generally encouraging for buyer sentiment around the mentioned stock or sector.",
        "negative": "The tone of this headline raises caution or risk concerns around the mentioned stock or sector.",
        "neutral": "This update sounds informational without an obvious positive or negative surprise.",
        "watch": "Confirm whether the stock's price and trading volume actually react strongly before acting.",
        "horizon": "Short Term (1–5 trading days)",
    },
}


def compute_impact_score(
    event_type: str,
    sentiment_score: float,
    credibility: float,
    published_at: datetime,
) -> float:
    event_weights = {
        "earnings": 0.90,
        "regulatory": 0.92,
        "corporate_action": 0.80,
        "macro": 0.78,
        "order_or_capex": 0.72,
        "general": 0.50,
    }
    base = event_weights.get(event_type, 0.50)
    age_hours = max(0.0, (datetime.now(timezone.utc) - published_at).total_seconds() / 3600.0)
    recency = max(0.25, 1.0 - (age_hours / 168.0))  # decays over 7 days
    impact = (base * 0.45 + credibility * 0.30 + abs(sentiment_score) * 0.25) * recency
    return round(min(1.0, impact), 3)


def detect_contradictory_news(sentiments: list[str]) -> bool:
    return "positive" in sentiments and "negative" in sentiments


def _impact_level_label(impact_score: float) -> str:
    if impact_score >= 0.72:
        return "High Impact"
    if impact_score >= 0.48:
        return "Medium Impact"
    return "Low Impact"


def _direction_label(sentiment_label: str) -> str:
    if sentiment_label == "positive":
        return "Positive (Likely Supportive)"
    if sentiment_label == "negative":
        return "Negative (Caution / Pressure)"
    return "Neutral / Mixed (Wait & Watch)"


def build_plain_english_impact(
    title: str,
    summary: str,
    event_type: str,
    sentiment_label: str,
    sentiment_score: float,
    impact_score: float,
    symbols: list[str],
    sectors: list[str],
) -> dict:
    """Build a detailed, non-commerce-friendly explanation of how a news item affects each stock."""
    meta = _EVENT_EXPLANATIONS.get(event_type, _EVENT_EXPLANATIONS["general"])
    tone_key = sentiment_label if sentiment_label in ("positive", "negative", "neutral") else "neutral"
    impact_level = _impact_level_label(impact_score)
    direction = _direction_label(tone_key)
    event_nice = event_type.replace("_", " ").title()

    stock_impacts: list[dict] = []
    if symbols:
        for sym in symbols:
            stock_name = friendly_stock_name(sym)
            sector = _SYMBOL_SECTOR.get(sym.upper(), sectors[0] if sectors else "Indian Market")
            if tone_key == "positive":
                reason = (
                    f"{stock_name} is directly mentioned in this {event_nice.lower()} update. "
                    f"{meta['positive']} If buyers agree, {stock_name} could see upward interest "
                    f"({impact_level.lower()}, confidence score {round(abs(sentiment_score) * 100)}%)."
                )
            elif tone_key == "negative":
                reason = (
                    f"{stock_name} is directly mentioned in this {event_nice.lower()} update. "
                    f"{meta['negative']} Sellers may become active around {stock_name} "
                    f"({impact_level.lower()}, caution score {round(abs(sentiment_score) * 100)}%)."
                )
            else:
                reason = (
                    f"{stock_name} is linked to this {event_nice.lower()} update. "
                    f"{meta['neutral']} Avoid reacting solely to the headline until price confirms direction."
                )

            stock_impacts.append(
                {
                    "symbol": sym,
                    "stock_name": stock_name,
                    "sector": sector,
                    "expected_direction": direction,
                    "impact_strength": impact_level,
                    "impact_score_pct": round(impact_score * 100, 1),
                    "simple_reason": reason,
                    "what_to_watch": meta["watch"],
                    "time_horizon": meta["horizon"],
                }
            )
    else:
        target_label = ", ".join(sectors) if sectors else "the broader Indian stock market"
        stock_impacts.append(
            {
                "symbol": "MARKET",
                "stock_name": f"Broad Market ({target_label})",
                "sector": target_label,
                "expected_direction": direction,
                "impact_strength": impact_level,
                "impact_score_pct": round(impact_score * 100, 1),
                "simple_reason": (
                    f"No single stock name was detected, so this {event_nice.lower()} news is more likely "
                    f"to ripple across {target_label}. {meta[tone_key]}"
                ),
                "what_to_watch": meta["watch"],
                "time_horizon": meta["horizon"],
            }
        )

    affected_names = ", ".join(item["stock_name"] for item in stock_impacts[:4])
    if tone_key == "positive":
        simple_summary = (
            f"Good news signal ({impact_level}) for {affected_names}. "
            f"In simple words: {meta['positive']}"
        )
    elif tone_key == "negative":
        simple_summary = (
            f"Warning / cautious signal ({impact_level}) for {affected_names}. "
            f"In simple words: {meta['negative']}"
        )
    else:
        simple_summary = (
            f"Informational update ({impact_level}) related to {affected_names}. "
            f"In simple words: {meta['neutral']}"
        )

    sector_ripple = (
        f"Related sectors that may also react: {', '.join(sectors)}. "
        "When one major company moves sharply, competitors in the same sector often move in sympathy."
        if sectors
        else "No major sector spillover detected; monitor index mood (Nifty 50 / Sensex) for confirmation."
    )

    return {
        "event_label": event_nice,
        "direction": direction,
        "sentiment": tone_key,
        "impact_level": impact_level,
        "impact_score_pct": round(impact_score * 100, 1),
        "simple_summary": simple_summary,
        "stock_impacts": stock_impacts,
        "sector_ripple": sector_ripple,
        "risk_reminder": (
            "Plain-English reminder: News can sometimes be 'already priced in' before you read it. "
            "Always check the stock chart, trend, and stop-loss before making any paper or real decision."
        ),
    }
