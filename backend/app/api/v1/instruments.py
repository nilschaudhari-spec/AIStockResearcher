"""Instrument master API routes."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_permission
from app.database.session import get_db
from app.models.user import User
from app.schemas.instrument import InstrumentCreate, InstrumentOut
from app.services.instrument_service import (
    create_instrument,
    get_instrument_by_symbol,
    search_instruments,
)

router = APIRouter(prefix="/instruments", tags=["Instruments"])


@router.get("", response_model=list[InstrumentOut])
async def list_instruments(
    q: str = Query(default=""),
    exchange: str | None = Query(default=None),
    instrument_type: str | None = Query(default=None),
    sector: str | None = Query(default=None),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    _: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list:
    return await search_instruments(db, q, exchange, instrument_type, sector, offset, limit)


@router.post("", response_model=InstrumentOut, status_code=status.HTTP_201_CREATED)
async def add_instrument(
    payload: InstrumentCreate,
    _: User = Depends(require_permission("scanner:write")),
    db: AsyncSession = Depends(get_db),
) -> object:
    return await create_instrument(db, payload)


@router.get("/{symbol}", response_model=InstrumentOut)
async def get_instrument(
    symbol: str,
    _: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> object:
    return await get_instrument_by_symbol(db, symbol)
