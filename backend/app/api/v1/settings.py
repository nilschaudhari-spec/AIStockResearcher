"""Application & user settings endpoints (safe public status only)."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.models.user import User

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.get("")
async def get_system_settings(current_user: User = Depends(get_current_user)) -> dict:
    settings = get_settings()
    return {
        "app_name": settings.app_name,
        "environment": settings.app_env,
        "safety": {
            "live_trading_enabled": settings.live_trading_enabled,
            "paper_trading_enabled": settings.paper_trading_enabled,
            "research_disclaimer_required": settings.research_disclaimer_required,
        },
        "ai_providers": settings.configured_ai_providers(),
        "default_ai_provider": settings.default_ai_provider,
        "user_preferences": current_user.preferences,
    }
