# Pending Tasks

## Active Unfinished Phases
- None (P0 through P20 implemented and verified within available host runtimes).

## External Credentials / Licensing Needed for Live Connectivity
- [ ] Licensed NSE / BSE / MCX market data feed credentials (`NSE_DATA_API_KEY`, `BSE_DATA_API_KEY`, `MCX_DATA_API_KEY`)
- [ ] Optional broker API keys (Zerodha / Angel One / Upstox / FYERS / Dhan) — live execution remains disabled by default
- [ ] LLM provider API keys (`OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY`) or local Ollama service
- [ ] External News API key & notification credentials (`NEWS_API_KEY`, `SMTP_*`, `TELEGRAM_*`, `FCM_SERVER_KEY`)
- [ ] Docker host for live container orchestration (`docker compose -f docker-compose.prod.yml up -d`)

## Verified Completed Tasks
- [x] P0: Architecture documentation & persistent state setup
- [x] P1: Docker Compose, Nginx, GitHub Actions CI, and project skeletons
- [x] P2: Authentication, JWT + Refresh rotation, RBAC, User settings
- [x] P3: SQLAlchemy 2.x models, Alembic initial migration, NSE/BSE/MCX instrument master, Market Data adapters & validation
- [x] P4: Technical Analysis Engine (24 indicator modules)
- [x] P5: Pattern Recognition & Breakout Detection Engine
- [x] P6: Market Scanner Engine, Profiles, Saved Scans & CSV Export
- [x] P7: News Intelligence Engine (ingestion, dedup, entity map, sentiment, credibility, impact)
- [x] P8: Fundamental Analysis Engine
- [x] P9: Market Regime, Derivatives (Greeks/IV/OI/Payoff), Independent Risk Engine & Portfolio Analytics
- [x] P10: Bias-controlled Backtesting Engine (Indian costs, walk-forward, Monte Carlo)
- [x] P11: Paper Trading Engine & Trade Journal
- [x] P12–P13: AI Agent Framework (12 agents, strict tool boundaries, LangGraph-compatible Supervisor, 34-section reports)
- [x] P14: Next.js + TypeScript + Tailwind Web App (25 built pages, Vitest passing)
- [x] P15: Kotlin + Jetpack Compose + Hilt + Room Android App (`testDebugUnitTest` + `assembleDebug` passing)
- [x] P16–P20: Celery IST schedules, WebSockets, Alerts/Notifications, Security tests, Scripts, Docs & Verified Release ZIP
