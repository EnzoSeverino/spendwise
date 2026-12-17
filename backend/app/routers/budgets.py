"""Budgets API (BR-01/02/03/04/05/19/20/21): per-user monthly limits with live progress."""

import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import (
    budget_already_exists,
    budget_category_inactive,
    budget_category_not_expense,
    budget_identity_immutable,
    budget_limit_not_positive,
    budget_not_found,
    category_not_found,
)
from app.core.security import get_current_user
from app.models.budget import Budget
from app.models.category import Category
from app.models.user import User
from app.schemas.budgets import MONTH_PATTERN, BudgetCopyIn, BudgetCopyOut, BudgetInput, BudgetOut
from app.services import budgets as budgets_service

router = APIRouter(prefix="/api/budgets", tags=["budgets"])


async def _get_owned_budget(
    session: AsyncSession, user: User, budget_id: uuid.UUID
) -> Budget:
    budget = await session.scalar(
        select(Budget).where(Budget.id == budget_id, Budget.user_id == user.id)
    )
    if budget is None:
        # BR-05: unknown and foreign ids share the same 404, no leak.
        raise budget_not_found()
    return budget


async def _resolve_category(
    session: AsyncSession, user: User, category_id: uuid.UUID
) -> Category:
    """D4's fixed order: owned (404) -> active (422) -> expense type (422, BR-19)."""
    category = await session.scalar(
        select(Category).where(Category.id == category_id, Category.user_id == user.id)
    )
    if category is None:
        # BR-05: unknown and foreign ids share the same no-leak envelope.
        raise category_not_found()
    if not category.is_active:
        raise budget_category_inactive()
    if category.type != "expense":
        raise budget_category_not_expense()
    return category


def _ensure_positive_limit(limit_amount: Decimal) -> None:
    # BR-02: a budget limit is strictly positive.
    if limit_amount <= 0:
        raise budget_limit_not_positive()


def _ensure_identity(budget: Budget, payload: BudgetInput) -> None:
    """A budget's category and month are fixed after creation (D4)."""
    stored_month = budgets_service.join_month(budget.year, budget.month)
    if payload.category_id != budget.category_id or payload.month != stored_month:
        raise budget_identity_immutable()


@router.get("", response_model=list[BudgetOut])
async def list_budgets(
    month: str = Query(pattern=MONTH_PATTERN),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[BudgetOut]:
    # The month is required and regex-validated: a malformed one is a 422.
    return await budgets_service.list_budgets(session, user.id, month)


@router.post("", response_model=BudgetOut, status_code=status.HTTP_201_CREATED)
async def create_budget(
    payload: BudgetInput,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> BudgetOut:
    # D4: owned (404) -> active (422) -> type (422) -> positive limit (422)
    # -> duplicate (409, BR-20).
    category = await _resolve_category(session, user, payload.category_id)
    _ensure_positive_limit(payload.limit_amount)
    year, month_number = budgets_service.split_month(payload.month)
    duplicate = await session.scalar(
        select(Budget.id).where(
            Budget.user_id == user.id,
            Budget.category_id == category.id,
            Budget.year == year,
            Budget.month == month_number,
        )
    )
    if duplicate is not None:
        raise budget_already_exists()
    budget = Budget(
        user_id=user.id,
        category_id=category.id,
        year=year,
        month=month_number,
        limit_amount=payload.limit_amount,
        currency=payload.currency,
    )
    session.add(budget)
    try:
        await session.commit()
    except IntegrityError:
        # Race backstop: the BR-20 unique constraint caught a concurrent create.
        await session.rollback()
        raise budget_already_exists() from None
    await session.refresh(budget)
    return await budgets_service.budget_out(session, user.id, budget, category)


@router.post("/copy-previous", response_model=BudgetCopyOut, status_code=status.HTTP_201_CREATED)
async def copy_previous_budgets(
    payload: BudgetCopyIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> BudgetCopyOut:
    created, skipped = await budgets_service.copy_previous_budgets(
        session, user.id, payload.month
    )
    return BudgetCopyOut(created=created, skipped=skipped)


@router.put("/{budget_id}", response_model=BudgetOut)
async def update_budget(
    budget_id: uuid.UUID,
    payload: BudgetInput,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> BudgetOut:
    # D4: same validation order as creation; revalidate everything before
    # touching the row so a rejected update leaves the budget unchanged.
    budget = await _get_owned_budget(session, user, budget_id)
    category = await _resolve_category(session, user, payload.category_id)
    _ensure_positive_limit(payload.limit_amount)
    _ensure_identity(budget, payload)
    budget.limit_amount = payload.limit_amount
    await session.commit()
    await session.refresh(budget)
    return await budgets_service.budget_out(session, user.id, budget, category)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_budget(
    budget_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    budget = await _get_owned_budget(session, user, budget_id)
    await session.delete(budget)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
