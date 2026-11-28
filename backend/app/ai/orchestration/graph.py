"""LangGraph-compatible stateful research workflow graph."""

import asyncio
from datetime import datetime, timezone
import time
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.agents.base_agent import AgentOutput
from app.ai.memory.memory_service import fetch_prior_research_memory
from app.ai.orchestration.checkpointing import save_workflow_checkpoint
from app.ai.orchestration.routing import classify_research_request
from app.ai.orchestration.state import ResearchWorkflowState
from app.ai.orchestration.validation import validate_evidence_and_detect_conflicts
from app.ai.orchestration.workflows import AGENT_REGISTRY
from app.ai.reports.research_report import build_34_section_research_report
from app.ai.tools.market_data_tools import tool_get_market_snapshot
from app.market_data.normalization import normalize_canonical_symbol
from app.models.research_report import ResearchReportRecord


async def run_research_graph(
    db: AsyncSession,
    user_id: str,
    symbol: str,
    request_text: str,
    timeframe: str = "1D",
    research_type: str | None = None,
    include_backtest: bool = True,
    ai_provider: str | None = None,
) -> dict:
    """Execute full multi-agent research graph:
    Classify -> Plan -> Data Retrieval & Validation -> Parallel Specialists ->
    Risk -> Optional Backtest -> Evidence & Conflict Check -> Supervisor -> Report Persistence.
    """
    t_start = time.perf_counter()
    wf_id = str(uuid.uuid4())
    canon = normalize_canonical_symbol(symbol)
    rtype, planned_agents = classify_research_request(request_text, research_type)

    state = ResearchWorkflowState(
        workflow_id=wf_id,
        user_id=user_id,
        request=request_text,
        instrument_symbol=canon,
        instruments=[canon],
        timeframe=timeframe,
        research_type=rtype,
        status="running",
        timestamps={"started_at": datetime.now(timezone.utc).isoformat()},
    )

    # Step 1: Data Retrieval & Validation
    snapshot = await tool_get_market_snapshot("market_regime_agent", db, canon, timeframe)
    prior_memory = await fetch_prior_research_memory(db, user_id, canon)
    bars = snapshot["bars"]
    state.instrument = snapshot["instrument"]
    state.freshness = snapshot["freshness"]
    state.market_data_quality = snapshot["quality"]

    context = {
        "canonical_symbol": canon,
        "timeframe": timeframe,
        "bars": bars,
        "db": db,
        "user_id": user_id,
        "prior_memory": prior_memory,
        "ai_provider": ai_provider,
    }

    # Step 2: Parallel Specialist Agent Execution
    # Note: DB-backed agents run sequentially on shared AsyncSession to avoid SQLAlchemy session concurrency conflicts,
    # while CPU-bound specialists run concurrently via asyncio.gather.
    cpu_agents = [a for a in planned_agents if a in ("market_regime_agent", "technical_agent", "pattern_agent", "derivatives_agent")]
    db_agents = [a for a in planned_agents if a in ("news_agent", "fundamental_agent", "portfolio_agent")]

    cpu_tasks = [AGENT_REGISTRY[a].run(context) for a in cpu_agents]
    cpu_results = await asyncio.gather(*cpu_tasks)
    outputs: dict[str, AgentOutput] = dict(zip(cpu_agents, cpu_results))

    for a in db_agents:
        outputs[a] = await AGENT_REGISTRY[a].run(context)

    state.technical_analysis = outputs["technical_agent"].findings if "technical_agent" in outputs else {}
    state.pattern_analysis = outputs["pattern_agent"].findings if "pattern_agent" in outputs else {}
    state.news_analysis = outputs["news_agent"].findings if "news_agent" in outputs else {}
    state.fundamental_analysis = outputs["fundamental_agent"].findings or None if "fundamental_agent" in outputs else None
    state.market_regime = outputs["market_regime_agent"].findings if "market_regime_agent" in outputs else {}
    state.derivatives_analysis = outputs["derivatives_agent"].findings if "derivatives_agent" in outputs else {}
    state.portfolio_analysis = outputs["portfolio_agent"].findings or None if "portfolio_agent" in outputs else None

    # Step 3: Independent Risk Analysis
    risk_ctx = {**context, "technical_findings": state.technical_analysis}
    outputs["risk_agent"] = await AGENT_REGISTRY["risk_agent"].run(risk_ctx)
    state.risk_analysis = outputs["risk_agent"].findings

    # Step 4: Backtest / Historical Validation when requested
    if include_backtest or rtype == "backtest_validation":
        outputs["backtesting_agent"] = await AGENT_REGISTRY["backtesting_agent"].run(context)
        state.backtest_analysis = outputs["backtesting_agent"].findings or None

    # Step 5: Evidence Validation & Conflict Detection
    val = validate_evidence_and_detect_conflicts(outputs, state.freshness, state.market_data_quality)
    state.validation_results = val
    state.evidence = val["evidence"]
    state.contradictions = val["contradictions"]
    state.missing_data = val["missing_data"]

    # Step 6: Supervisor Review
    sup_ctx = {
        **context,
        "agent_outputs": outputs,
        "contradictions": state.contradictions,
        "missing_data": state.missing_data,
    }
    outputs["supervisor_agent"] = await AGENT_REGISTRY["supervisor_agent"].run(sup_ctx)
    state.agent_outputs = {k: v.model_dump(mode="json") for k, v in outputs.items()}

    # Step 7: 34-Section Report Generation & Persistence
    report = build_34_section_research_report(state.model_dump())
    state.final_report = report
    state.status = "completed"
    elapsed_ms = round((time.perf_counter() - t_start) * 1000, 2)
    state.timestamps["completed_at"] = datetime.now(timezone.utc).isoformat()

    await save_workflow_checkpoint(
        db=db,
        workflow_id=wf_id,
        user_id=user_id,
        request_text=request_text,
        canonical_symbol=canon,
        research_type=rtype,
        status=state.status,
        execution_ms=elapsed_ms,
        state_snapshot={"status": state.status, "research_score": report["31_research_score"], "risk_score": report["32_risk_score"]},
        agent_outputs=outputs,
    )

    rep_record = ResearchReportRecord(
        user_id=user_id,
        workflow_id=wf_id,
        canonical_symbol=canon,
        exchange=state.instrument.get("exchange", "NSE"),
        timeframe=timeframe,
        research_score=report["31_research_score"],
        risk_score=report["32_risk_score"],
        report_json=report,
    )
    db.add(rep_record)
    await db.commit()
    await db.refresh(rep_record)

    return {
        "report_id": rep_record.id,
        "workflow_id": wf_id,
        "status": state.status,
        "execution_ms": elapsed_ms,
        "agent_outputs": state.agent_outputs,
        "report": report,
    }
