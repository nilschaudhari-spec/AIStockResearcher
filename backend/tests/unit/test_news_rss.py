"""Unit tests for public Indian market RSS parsing and HTML cleanup."""

from app.news_intelligence.rss_fetcher import parse_rss_xml, strip_html

SAMPLE_RSS = b"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>ET Markets</title>
    <item>
      <title>TCS Q4 profit beats estimates on &amp; strong deal wins</title>
      <description>&lt;p&gt;Revenue rose &lt;b&gt;8% YoY&lt;/b&gt; with margin expansion.&lt;/p&gt;</description>
      <link>https://example.com/tcs-q4</link>
      <pubDate>Sun, 20 Dec 2026 09:30:00 +0530</pubDate>
    </item>
    <item>
      <title>RBI holds repo rate steady</title>
      <description>Banking stocks watch policy commentary.</description>
      <link>https://example.com/rbi</link>
      <pubDate>Sun, 20 Dec 2026 08:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>
"""


def test_strip_html_and_parse_rss_xml():
    assert strip_html("<b>Hello &amp; <i>World</i></b>") == "Hello & World"
    items = parse_rss_xml(SAMPLE_RSS, "Economic Times Markets", max_items=10)
    assert len(items) == 2
    assert items[0].title == "TCS Q4 profit beats estimates on & strong deal wins"
    assert items[0].summary == "Revenue rose 8% YoY with margin expansion."
    assert items[0].source == "Economic Times Markets"
    assert items[0].url == "https://example.com/tcs-q4"
    assert items[0].published_at is not None
    assert items[0].published_at.tzinfo is not None
