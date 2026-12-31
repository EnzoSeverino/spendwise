"""Budgets thin HTTP router."""

import uuid

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.application import budgets as budgets_service
from app.domain.dates import MONTH_PATTERN
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_session
from app.presentation.dependencies import get_current_user
from app.presentation.schemas.budgets import BudgetCopyIn, BudgetCopyOut, BudgetInput, BudgetOut

router = APIRouter(prefix="/api/budgets", tags=["budgets"])


@router.get("", response_model=list[BudgetOut])
async def list_budgets(
    month: str = Query(pattern=MONTH_PATTERN),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[BudgetOut]:
    return await budgets_service.list_budgets(session, user.id, month)


@router.post("", response_model=BudgetOut, status_code=status.HTTP_201_CREATED)
async def create_budget(
    payload: BudgetInput,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> BudgetOut:
    return await budgets_service.create_budget(session, user, payload)


@router.post("/copy-previous", response_model=BudgetCopyOut, status_code=status.HTTP_201_CREATED)
async def copy_previous_budgets(
    payload: BudgetCopyIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> BudgetCopyOut:
    return await budgets_service.copy_previous_budgets(session, user.id, payload.month)


@router.put("/{budget_id}", response_model=BudgetOut)
async def update_budget(
    budget_id: uuid.UUID,
    payload: BudgetInput,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> BudgetOut:
    return await budgets_service.update_budget(session, user, budget_id, payload)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_budget(
    budget_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    await budgets_service.delete_budget(session, user, budget_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
