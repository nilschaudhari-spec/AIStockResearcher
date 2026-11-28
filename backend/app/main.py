"""FastAPI application entrypoint."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse

from app.api.router import api_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.middleware import CorrelationAndSecurityMiddleware
from app.database.session import init_db
from app.utils.market_calendar import get_market_session, now_ist
from app.websocket.endpoints import ws_router
from app.websocket.manager import ws_manager


@asynccontextmanager
async def lifespan(_: FastAPI):
    configure_logging()
    await init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="Agentic AI Stock Market Researcher for NSE, BSE, and MCX",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(CorrelationAndSecurityMiddleware)
    register_exception_handlers(app)

    @app.get("/health", tags=["Health"])
    async def health() -> dict:
        return {
            "status": "ok",
            "app": settings.app_name,
            "environment": settings.app_env,
            "live_trading_enabled": settings.live_trading_enabled,
            "paper_trading_enabled": settings.paper_trading_enabled,
            "ist_time": now_ist().isoformat(),
            "nse_session": get_market_session(exchange="NSE"),
            "mcx_session": get_market_session(exchange="MCX"),
        }

    @app.get("/metrics", tags=["Monitoring"], response_class=PlainTextResponse)
    async def prometheus_metrics() -> str:
        live_val = 1 if settings.live_trading_enabled else 0
        paper_val = 1 if settings.paper_trading_enabled else 0
        ws_count = len(ws_manager.active_connections)
        lines = [
            "# HELP stock_researcher_live_trading_enabled Whether live trading is enabled (0=disabled)",
            "# TYPE stock_researcher_live_trading_enabled gauge",
            f"stock_researcher_live_trading_enabled {live_val}",
            "# HELP stock_researcher_paper_trading_enabled Whether paper trading is enabled",
            "# TYPE stock_researcher_paper_trading_enabled gauge",
            f"stock_researcher_paper_trading_enabled {paper_val}",
            "# HELP stock_researcher_ws_connections Active WebSocket connections",
            "# TYPE stock_researcher_ws_connections gauge",
            f"stock_researcher_ws_connections {ws_count}",
        ]
        return "\n".join(lines) + "\n"

    app.include_router(api_router, prefix=settings.api_v1_prefix)
    app.include_router(ws_router)
    return app


app = create_app()
