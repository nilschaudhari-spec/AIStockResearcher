"""News intelligence API schemas."""

from datetime import datetime

from pydantic import BaseModel, Field

from app.news_intelligence.normalization import RawNewsItem


class NewsIngestRequest(BaseModel):
    items: list[RawNewsItem] = Field(min_length=1)


class StockImpactItem(BaseModel):
    symbol: str
    stock_name: str
    sector: str
    expected_direction: str
    impact_strength: str
    impact_score_pct: float
    simple_reason: str
    what_to_watch: str
    time_horizon: str


class NewsImpactDetails(BaseModel):
    event_label: str
    direction: str
    sentiment: str
    impact_level: str
    impact_score_pct: float
    simple_summary: str
    stock_impacts: list[StockImpactItem] = Field(default_factory=list)
    sector_ripple: str
    risk_reminder: str


class NewsArticleOut(BaseModel):
    id: str
    title: str
    summary: str
    source: str
    url: str
    published_at: datetime
    event_type: str
    sentiment_label: str
    sentiment_score: float
    credibility_score: float
    impact_score: float
    symbols: list[str]
    sectors: list[str]
    impact_details: NewsImpactDetails | None = None

    model_config = {"from_attributes": True}
