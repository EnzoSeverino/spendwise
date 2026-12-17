"""Budget progress computation seam (design D3).

Spent amounts are never stored: every read recomputes them from the owner's
own expense movements (the BR-08 philosophy), so movement edits, deletes, and
backdated rows can never desync a budget. For a (user, month) the list path
runs one batched ``GROUP BY category_id`` sum over the month-window predicate
riding ``ix_transactions_user_date``; Python stitches the sums onto the
budgets and derives the BR-21 alert state from the rounded percentage so the
displayed number and its color can never disagree.
"""

import uuid
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.budget import Budget
from app.models.category import Category
from app.models.transaction import Transaction
from app.schemas.budgets import BudgetCategoryRef, BudgetOut, BudgetStatus
from app.services.dashboard import month_start, next_month_start, previous_month

ZERO = Decimal("0.00")


def split_month(month: str) -> tuple[int, int]:
    """``YYYY-MM`` wire key to the stored ``(year, month)`` integers (D1/D2)."""
    year, month_number = (int(part) for part in month.split("-"))
    return year, month_number


def join_month(year: int, month: int) -> str:
    """Stored ``(year, month)`` integers back to the ``YYYY-MM`` wire key (D2)."""
    return f"{year:04d}-{month:02d}"


def alert_state(percentage: float) -> BudgetStatus:
    """BR-21 state derived from the *rounded* percentage.

    ``ok`` below 80, ``warning`` from 80 up to but not including 100,
    ``exceeded`` from 100 onwards — so a 79.96 raw value that rounds to
    ``80.0`` alerts as ``warning`` exactly as displayed.
    """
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


async def _spent_by_category(
    session: AsyncSession,
    user_id: uuid.UUID,
    category_ids: list[uuid.UUID],
    month: str,
) -> dict[tuple[uuid.UUID, str], Decimal]:
    """One grouped sum per (user, month, currency) over the budgeted categories."""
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
    """The user's budgets for ``month`` with live BR-21 progress (D3/D4).

    Ordered by consumed percentage descending with a category-name tiebreak,
    so the dashboard panel's exceeded-first ordering comes free.
    """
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
    """Single-budget progress for the create/update responses."""
    spent_by_category = await _spent_by_category(
        session, user_id, [budget.category_id], join_month(budget.year, budget.month)
    )
    return _to_out(
        budget, category, spent_by_category.get((budget.category_id, budget.currency), ZERO)
    )


async def copy_previous_budgets(
    session: AsyncSession, user_id: uuid.UUID, month: str
) -> tuple[list[BudgetOut], int]:
    """Copy previous month's active expense budgets into ``month`` idempotently."""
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
        return [], 0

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
        return [], skipped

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
    return created_outs, skipped
