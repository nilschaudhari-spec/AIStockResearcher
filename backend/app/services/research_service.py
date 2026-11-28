"""Research workflow and report persistence service."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.orchestration.execution import execute_research_workflow
from app.audit.audit_service import AuditService
from app.audit.events import RESEARCH_WORKFLOW_RUN
from app.core.exceptions import NotFoundError
from app.models.agent import AgentTaskLog, AgentWorkflowRun
from app.models.research_report import ResearchReportRecord
from app.schemas.research import ResearchRunRequest


async def run_and_persist_research(
    db: AsyncSession, user_id: str, payload: ResearchRunRequest
) -> dict:
    result = await execute_research_workflow(
        db=db,
        user_id=user_id,
        symbol=payload.canonical_symbol,
        request_text=payload.request_text,
        timeframe=payload.timeframe,
        research_type=payload.research_type,
        include_backtest=payload.include_backtest,
        ai_provider=payload.ai_provider,
    )
    await AuditService.record(
        db,
        RESEARCH_WORKFLOW_RUN,
        "research",
        "generate_report",
        user_id=user_id,
        details={"symbol": payload.canonical_symbol, "report_id": result["report_id"]},
    )
    return result


async def list_research_reports(db: AsyncSession, user_id: str) -> list[ResearchReportRecord]:
    return list(
        (
            await db.execute(
                select(ResearchReportRecord)
                .where(ResearchReportRecord.user_id == user_id)
                .order_by(ResearchReportRecord.created_at.desc())
            )
        )
        .scalars()
        .all()
    )


async def get_research_report(
    db: AsyncSession, user_id: str, report_id: str
) -> ResearchReportRecord:
    rec = (
        await db.execute(
            select(ResearchReportRecord).where(
                ResearchReportRecord.id == report_id,
                ResearchReportRecord.user_id == user_id,
            )
        )
    ).scalar_one_or_none()
    if rec is None:
        raise NotFoundError("Research report not found")
    return rec


async def list_agent_workflows(db: AsyncSession, user_id: str) -> list[AgentWorkflowRun]:
    return list(
        (
            await db.execute(
                select(AgentWorkflowRun)
                .where(AgentWorkflowRun.user_id == user_id)
                .order_by(AgentWorkflowRun.created_at.desc())
            )
        )
        .scalars()
        .all()
    )


async def get_workflow_logs(db: AsyncSession, workflow_id: str) -> list[AgentTaskLog]:
    return list(
        (
            await db.execute(
                select(AgentTaskLog)
                .where(AgentTaskLog.workflow_id == workflow_id)
                .order_by(AgentTaskLog.created_at.asc())
            )
        )
        .scalars()
        .all()
    )
