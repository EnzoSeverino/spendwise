"""Transactions thin HTTP router."""

import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.application import transactions as transactions_service
from app.domain.dates import MONTH_PATTERN
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_session
from app.presentation.dependencies import get_current_user
from app.presentation.schemas.account import CurrencyCode
from app.presentation.schemas.transaction import (
    TransactionIn,
    TransactionOut,
    TransactionPageOut,
    TransactionType,
    TransactionUpdateIn,
)

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


@router.get("", response_model=TransactionPageOut)
async def list_transactions(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    page: int = Query(1, ge=1, le=10000),
    page_size: int = Query(20, ge=1, le=100),
    movement_type: TransactionType | None = Query(default=None, alias="type"),
    category_id: uuid.UUID | None = None,
    account_id: uuid.UUID | None = None,
    currency: CurrencyCode | None = None,
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
    date_from: date | None = None,
    date_to: date | None = None,
    search: str | None = Query(default=None, max_length=140),
) -> TransactionPageOut:
    return await transactions_service.list_transactions(
        session,
        user,
        page=page,
        page_size=page_size,
        movement_type=movement_type,
        category_id=category_id,
        account_id=account_id,
        currency=currency,
        month=month,
        date_from=date_from,
        date_to=date_to,
        search=search,
    )


@router.get("/export")
async def export_transactions(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    movement_type: TransactionType | None = Query(default=None, alias="type"),
    category_id: uuid.UUID | None = None,
    account_id: uuid.UUID | None = None,
    currency: CurrencyCode | None = None,
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
    date_from: date | None = None,
    date_to: date | None = None,
    search: str | None = Query(default=None, max_length=140),
) -> Response:
    csv_bytes = await transactions_service.export_transactions_csv(
        session,
        user,
        movement_type=movement_type,
        category_id=category_id,
        account_id=account_id,
        currency=currency,
        month=month,
        date_from=date_from,
        date_to=date_to,
        search=search,
    )
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="spendwise-movimientos.csv"'},
    )


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    payload: TransactionIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> TransactionOut:
    return await transactions_service.create_transaction(session, user, payload)


@router.put("/{transaction_id}", response_model=TransactionOut)
async def update_transaction(
    transaction_id: uuid.UUID,
    payload: TransactionUpdateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> TransactionOut:
    return await transactions_service.update_transaction(session, user, transaction_id, payload)


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_transaction(
    transaction_id: uuid.UUID,
    scope: Literal["single", "group"] = Query(default="single"),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    await transactions_service.delete_transaction(session, user, transaction_id, scope=scope)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
