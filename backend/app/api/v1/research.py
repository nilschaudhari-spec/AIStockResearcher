"""AI Research Report API routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.database.session import get_db
from app.models.user import User
from app.schemas.research import (
    ResearchReportDetailOut,
    ResearchReportSummaryOut,
    ResearchRunRequest,
)
from app.services.research_service import (
    get_research_report,
    list_research_reports,
    run_and_persist_research,
)

router = APIRouter(prefix="/research", tags=["AI Research"])


@router.post("/run")
async def run_research(
    payload: ResearchRunRequest,
    current_user: User = Depends(require_permission("research:run")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await run_and_persist_research(db, current_user.id, payload)


@router.get("/reports", response_model=list[ResearchReportSummaryOut])
async def get_reports(
    current_user: User = Depends(require_permission("research:read")),
    db: AsyncSession = Depends(get_db),
) -> list:
    return await list_research_reports(db, current_user.id)


@router.get("/reports/{report_id}", response_model=ResearchReportDetailOut)
async def get_report_detail(
    report_id: str,
    current_user: User = Depends(require_permission("research:read")),
    db: AsyncSession = Depends(get_db),
) -> object:
    return await get_research_report(db, current_user.id, report_id)
