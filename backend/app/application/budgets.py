"""Budgets application use-cases (BR-01/02/03/04/05/19/20/21)."""

import uuid
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.dates import join_month, month_start, next_month_start, previous_month, split_month
from app.domain.errors import (
    budget_already_exists,
    budget_category_inactive,
    budget_category_not_expense,
    budget_identity_immutable,
    budget_limit_not_positive,
    budget_not_found,
    category_not_found,
)
from app.infrastructure.db.models.budget import Budget
from app.infrastructure.db.models.category import Category
from app.infrastructure.db.models.transaction import Transaction
from app.infrastructure.db.models.user import User
from app.presentation.schemas.budgets import (
    BudgetCategoryRef,
    BudgetCopyOut,
    BudgetInput,
    BudgetOut,
    BudgetStatus,
)

ZERO = Decimal("0.00")


def alert_state(percentage: float) -> BudgetStatus:
    """BR-21 state derived from the rounded percentage."""
    if percentage >= 100:
        return "exceeded"
    if percentage >= 80:
        return "warning"
    return "ok"


def _to_out(budget: Budget, category: Category, spent: Decimal) -> BudgetOut:
    percentage = round(float(spent / budget.limit_amount * 100), 1)
    return BudgetOut(
        id=budget.id,
        month=join_month(budget.year, budget.month),
        category=BudgetCategoryRef(
            id=category.id,
            name=category.name,
            color=category.color,
            icon_key=category.icon_key,
            is_active=category.is_active,
        ),
        limit_amount=budget.limit_amount,
        spent_amount=spent,
        percentage=percentage,
        status=alert_state(percentage),
        currency=budget.currency,
    )


async def _get_owned_budget(
    session: AsyncSession, user: User, budget_id: uuid.UUID
) -> Budget:
    budget = await session.scalar(
        select(Budget).where(Budget.id == budget_id, Budget.user_id == user.id)
    )
    if budget is None:
        raise budget_not_found()
    return budget


async def _resolve_category(
    session: AsyncSession, user: User, category_id: uuid.UUID
) -> Category:
    category = await session.scalar(
        select(Category).where(Category.id == category_id, Category.user_id == user.id)
    )
    if category is None:
        raise category_not_found()
    if not category.is_active:
        raise budget_category_inactive()
    if category.type != "expense":
        raise budget_category_not_expense()
    return category


def _ensure_positive_limit(limit_amount: Decimal) -> None:
    if limit_amount <= 0:
        raise budget_limit_not_positive()


def _ensure_identity(budget: Budget, payload: BudgetInput) -> None:
    stored_month = join_month(budget.year, budget.month)
    if payload.category_id != budget.category_id or payload.month != stored_month:
        raise budget_identity_immutable()


async def _spent_by_category(
    session: AsyncSession,
    user_id: uuid.UUID,
    category_ids: list[uuid.UUID],
    month: str,
) -> dict[tuple[uuid.UUID, str], Decimal]:
    if not category_ids:
        return {}
    start = month_start(month)
    end = next_month_start(month)
    rows = await session.execute(
        select(Transaction.category_id, Transaction.currency, func.sum(Transaction.amount))
        .where(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.category_id.in_(category_ids),
            Transaction.transaction_date >= start,
            Transaction.transaction_date < end,
        )
        .group_by(Transaction.category_id, Transaction.currency)
    )
    return {
        (category_id, currency): total
        for category_id, currency, total in rows
        if category_id is not None
    }


async def list_budgets(
    session: AsyncSession, user_id: uuid.UUID, month: str
) -> list[BudgetOut]:
    year, month_number = split_month(month)
    rows = await session.execute(
        select(Budget, Category)
        .join(Category, Budget.category_id == Category.id)
        .where(
            Budget.user_id == user_id,
            Budget.year == year,
            Budget.month == month_number,
        )
    )
    pairs = list(rows)
    spent_by_category = await _spent_by_category(
        session, user_id, [budget.category_id for budget, _ in pairs], month
    )
    items = [
        _to_out(
            budget,
            category,
            spent_by_category.get((budget.category_id, budget.currency), ZERO),
        )
        for budget, category in pairs
    ]
    items.sort(key=lambda item: (-item.percentage, item.category.name.lower()))
    return items


async def budget_out(
    session: AsyncSession, user_id: uuid.UUID, budget: Budget, category: Category
) -> BudgetOut:
    spent_by_category = await _spent_by_category(
        session, user_id, [budget.category_id], join_month(budget.year, budget.month)
    )
    return _to_out(
        budget, category, spent_by_category.get((budget.category_id, budget.currency), ZERO)
    )


async def create_budget(
    session: AsyncSession, user: User, payload: BudgetInput
) -> BudgetOut:
    category = await _resolve_category(session, user, payload.category_id)
    _ensure_positive_limit(payload.limit_amount)
    year, month_number = split_month(payload.month)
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
        await session.rollback()
        raise budget_already_exists() from None
    await session.refresh(budget)
    return await budget_out(session, user.id, budget, category)


async def update_budget(
    session: AsyncSession, user: User, budget_id: uuid.UUID, payload: BudgetInput
) -> BudgetOut:
    budget = await _get_owned_budget(session, user, budget_id)
    category = await _resolve_category(session, user, payload.category_id)
    _ensure_positive_limit(payload.limit_amount)
    _ensure_identity(budget, payload)
    budget.limit_amount = payload.limit_amount
    await session.commit()
    await session.refresh(budget)
    return await budget_out(session, user.id, budget, category)


async def delete_budget(
    session: AsyncSession, user: User, budget_id: uuid.UUID
) -> None:
    budget = await _get_owned_budget(session, user, budget_id)
    await session.delete(budget)
    await session.commit()


async def copy_previous_budgets(
    session: AsyncSession, user_id: uuid.UUID, month: str
) -> BudgetCopyOut:
    prev_year, prev_num = split_month(previous_month(month))
    target_year, target_num = split_month(month)

    prev_rows = list(
        await session.execute(
            select(Budget, Category)
            .join(Category, Budget.category_id == Category.id)
            .where(
                Budget.user_id == user_id,
                Budget.year == prev_year,
                Budget.month == prev_num,
            )
        )
    )
    if not prev_rows:
        return BudgetCopyOut(created=[], skipped=0)

    existing_category_ids = set(
        await session.scalars(
            select(Budget.category_id).where(
                Budget.user_id == user_id,
                Budget.year == target_year,
                Budget.month == target_num,
            )
        )
    )

    to_create: list[tuple[Budget, Category]] = []
    skipped = 0
    for prev_budget, category in prev_rows:
        if (
            not category.is_active
            or category.type != "expense"
            or prev_budget.category_id in existing_category_ids
        ):
            skipped += 1
            continue
        new_budget = Budget(
            user_id=user_id,
            category_id=prev_budget.category_id,
            year=target_year,
            month=target_num,
            limit_amount=prev_budget.limit_amount,
            currency=prev_budget.currency,
        )
        session.add(new_budget)
        to_create.append((new_budget, category))
        existing_category_ids.add(prev_budget.category_id)

    if not to_create:
        return BudgetCopyOut(created=[], skipped=skipped)

    await session.commit()
    spent_by_category = await _spent_by_category(
        session, user_id, [budget.category_id for budget, _ in to_create], month
    )
    created_outs = [
        _to_out(
            budget,
            category,
            spent_by_category.get((budget.category_id, budget.currency), ZERO),
        )
        for budget, category in to_create
    ]
    created_outs.sort(key=lambda item: (-item.percentage, item.category.name.lower()))
    return BudgetCopyOut(created=created_outs, skipped=skipped)
