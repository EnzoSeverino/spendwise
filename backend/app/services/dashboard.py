"""Month-scoped dashboard aggregation seam (design D2).

Every aggregate derives from the owner's own transactions (BR-22..24): the
month-window predicate over the indexed ``(user_id, transaction_date)``, the
``services/balances.py`` seam for Balance Total (BR-08/BR-10), and one
``GROUP BY`` query per aggregate. The router stays a thin HTTP edge.
"""

import math
import uuid
from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import case, func, literal_column, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.account import Account
from app.models.budget import Budget
from app.models.category import Category
from app.models.transaction import Transaction
from app.schemas.dashboard import (
    CategoryDistributionItem,
    DashboardCategoryDistributionOut,
    DashboardEvolutionOut,
    DashboardInsight,
    DashboardInsightsOut,
    DashboardKpisOut,
    EvolutionPoint,
)
from app.services.balances import current_balances

ZERO = Decimal("0.00")
MONTH_PATTERN = r"^(19|20)\d{2}-(0[1-9]|1[0-2])$"


def month_start(month: str) -> date:
    """First calendar day of a ``YYYY-MM`` month."""
    year, month_number = (int(part) for part in month.split("-"))
    return date(year, month_number, 1)


def next_month_start(month: str) -> date:
    """First day of the month after ``month`` (December rolls over, D13)."""
    year, month_number = (int(part) for part in month.split("-"))
    if month_number == 12:
        return date(year + 1, 1, 1)
    return date(year, month_number + 1, 1)


def evolution_months(month: str) -> list[str]:
    """The six ``YYYY-MM`` keys ending at ``month``, chronological (BR-24)."""
    year, month_number = (int(part) for part in month.split("-"))
    keys: list[str] = []
    for offset in range(5, -1, -1):
        # 0-based month index, possibly negative: floor math rolls the year.
        month_index = month_number - 1 - offset
        window_year = year + month_index // 12
        window_month = month_index % 12 + 1
        keys.append(f"{window_year:04d}-{window_month:02d}")
    return keys


def previous_month(month: str) -> str:
    """The ``YYYY-MM`` key before ``month`` (January rolls back, D13)."""
    year, month_number = (int(part) for part in month.split("-"))
    month_index = month_number - 2  # 0-based index of the previous month.
    return f"{year + month_index // 12:04d}-{month_index % 12 + 1:02d}"


async def month_sums(
    session: AsyncSession,
    user_id: uuid.UUID,
    start: date,
    end: date,
    currency: str = "ARS",
) -> tuple[Decimal, Decimal]:
    """Income and expense totals over ``[start, end)`` in one grouped query (D2)."""
    rows = await session.execute(
        select(Transaction.type, func.sum(Transaction.amount))
        .where(
            Transaction.user_id == user_id,
            Transaction.currency == currency,
            Transaction.transaction_date >= start,
            Transaction.transaction_date < end,
        )
        .group_by(Transaction.type)
    )
    sums = {movement_type: total for movement_type, total in rows}
    return sums.get("income", ZERO), sums.get("expense", ZERO)


def variation(actual: Decimal, previous: Decimal) -> float | None:
    """BR-23: percentage change against the previous month, no division by zero.

    ``((actual - previous) / abs(previous)) * 100`` rounded to 2 decimals;
    ``null`` when the previous month is `0` and the current value is not (any
    sign — the D3 generalization keeps negative savings safe); ``0`` when both
    are `0`. Dividing by ``abs(previous)`` preserves sign semantics when
    ``previous`` is negative (e.g. -100 to +100 is +200%).
    """
    if previous == 0:
        return None if actual != 0 else 0.0
    change = (actual - previous) / abs(previous) * 100
    return float(change.quantize(Decimal("0.01")))


async def balance_total(
    session: AsyncSession, user_id: uuid.UUID, currency: str = "ARS"
) -> tuple[Decimal, int]:
    """BR-22: current balances and active count scoped to ``currency``."""
    balances = await current_balances(session, user_id)
    account_rows = list(
        await session.execute(
            select(Account.id, Account.is_active).where(
                Account.user_id == user_id, Account.currency == currency
            )
        )
    )
    total = sum((balances.get(account_id, ZERO) for account_id, _ in account_rows), ZERO)
    active_accounts = sum(1 for _, is_active in account_rows if is_active)
    return total, active_accounts


async def _two_month_sums(
    session: AsyncSession,
    user_id: uuid.UUID,
    previous_start: date,
    start: date,
    end: date,
    currency: str = "ARS",
) -> tuple[Decimal, Decimal, Decimal, Decimal]:
    """Current and previous month income/expense totals in one grouped query."""
    row = (
        await session.execute(
            select(
                func.coalesce(
                    func.sum(
                        case(
                            (
                                (Transaction.transaction_date >= start)
                                & (Transaction.type == "income"),
                                Transaction.amount,
                            )
                        )
                    ),
                    0,
                ),
                func.coalesce(
                    func.sum(
                        case(
                            (
                                (Transaction.transaction_date >= start)
                                & (Transaction.type == "expense"),
                                Transaction.amount,
                            )
                        )
                    ),
                    0,
                ),
                func.coalesce(
                    func.sum(
                        case(
                            (
                                (Transaction.transaction_date < start)
                                & (Transaction.type == "income"),
                                Transaction.amount,
                            )
                        )
                    ),
                    0,
                ),
                func.coalesce(
                    func.sum(
                        case(
                            (
                                (Transaction.transaction_date < start)
                                & (Transaction.type == "expense"),
                                Transaction.amount,
                            )
                        )
                    ),
                    0,
                ),
            ).where(
                Transaction.user_id == user_id,
                Transaction.currency == currency,
                Transaction.transaction_date >= previous_start,
                Transaction.transaction_date < end,
            )
        )
    ).one()
    return row[0], row[1], row[2], row[3]


async def kpis(
    session: AsyncSession, user_id: uuid.UUID, month: str, currency: str = "ARS"
) -> DashboardKpisOut:
    """BR-22 KPIs for ``month`` with the BR-23 variations (design D3)."""
    start = month_start(month)
    end = next_month_start(month)
    previous_start = month_start(previous_month(month))
    income, expense, previous_income, previous_expense = await _two_month_sums(
        session, user_id, previous_start, start, end, currency
    )
    savings = income - expense
    previous_savings = previous_income - previous_expense
    total, active_accounts = await balance_total(session, user_id, currency)
    return DashboardKpisOut(
        month=month,
        balance_total=total,
        active_accounts=active_accounts,
        income=income,
        expense=expense,
        savings=savings,
        income_variation=variation(income, previous_income),
        expense_variation=variation(expense, previous_expense),
        savings_variation=variation(savings, previous_savings),
    )


async def evolution(
    session: AsyncSession, user_id: uuid.UUID, month: str, currency: str = "ARS"
) -> DashboardEvolutionOut:
    """BR-24: the continuous six-month series ending at ``month``.

    One ``GROUP BY to_char(transaction_date, 'YYYY-MM')`` query (D2) over the
    window, then Python stitches explicit zero entries onto the calendar so
    months without movements never break the chart line.
    """
    keys = evolution_months(month)
    window_start = month_start(keys[0])
    window_end = next_month_start(month)
    # The format string must be an inline literal: as a bind parameter the
    # SELECT and GROUP BY renderings differ and PostgreSQL rejects the grouping.
    month_key = func.to_char(Transaction.transaction_date, literal_column("'YYYY-MM'"))
    rows = await session.execute(
        select(
            month_key,
            func.sum(case((Transaction.type == "income", Transaction.amount))),
            func.sum(case((Transaction.type == "expense", Transaction.amount))),
        )
        .where(
            Transaction.user_id == user_id,
            Transaction.currency == currency,
            Transaction.transaction_date >= window_start,
            Transaction.transaction_date < window_end,
        )
        .group_by(month_key)
    )
    totals = {key: (income or ZERO, expense or ZERO) for key, income, expense in rows}
    series = []
    for key in keys:
        income, expense = totals.get(key, (ZERO, ZERO))
        series.append(EvolutionPoint(month=key, income=income, expense=expense))
    return DashboardEvolutionOut(month=month, series=series)


async def expenses_by_category(
    session: AsyncSession, user_id: uuid.UUID, month: str, currency: str = "ARS"
) -> DashboardCategoryDistributionOut:
    """BR-22 distribution: expenses grouped by category, biggest slice first.

    Percentages are display-level: ``amount / total * 100`` rounded to 2
    decimals (D2/D4) and may not sum to exactly 100 after rounding.
    """
    start = month_start(month)
    end = next_month_start(month)
    rows = await session.execute(
        select(
            Category.id,
            Category.name,
            Category.color,
            Category.icon_key,
            func.sum(Transaction.amount).label("amount"),
        )
        .join(Category, Transaction.category_id == Category.id)
        .where(
            Transaction.user_id == user_id,
            Transaction.currency == currency,
            Transaction.type == "expense",
            Transaction.transaction_date >= start,
            Transaction.transaction_date < end,
        )
        .group_by(Category.id, Category.name, Category.color, Category.icon_key)
        .order_by(func.sum(Transaction.amount).desc())
    )
    rows = list(rows)
    total = sum((amount for *_, amount in rows), ZERO)
    items = [
        CategoryDistributionItem(
            category_id=category_id,
            name=name,
            color=color,
            icon_key=icon_key,
            amount=amount,
            percentage=round(float(amount / total * 100), 2) if total else 0.0,
        )
        for category_id, name, color, icon_key, amount in rows
    ]
    return DashboardCategoryDistributionOut(month=month, items=items)


def _shift_month(month: str, delta: int) -> str:
    year, month_number = (int(part) for part in month.split("-"))
    month_index = month_number - 1 + delta
    return f"{year + month_index // 12:04d}-{month_index % 12 + 1:02d}"


def _argentina_today() -> date:
    return datetime.now(timezone(timedelta(hours=-3))).date()


_TONE_PRIORITY = {"alert": 0, "warning": 1, "positive": 2, "info": 3}


async def insights(
    session: AsyncSession, user_id: uuid.UUID, month: str, currency: str = "ARS"
) -> DashboardInsightsOut:
    """Deterministic SQL-driven spending insights and projections for ``month``."""
    start = month_start(month)
    end = next_month_start(month)
    baseline_start = month_start(_shift_month(month, -3))

    month_key = func.to_char(Transaction.transaction_date, literal_column("'YYYY-MM'"))
    rows = list(
        await session.execute(
            select(
                Category.id,
                Category.name,
                month_key.label("month_key"),
                func.sum(Transaction.amount),
            )
            .join(Category, Transaction.category_id == Category.id)
            .where(
                Transaction.user_id == user_id,
                Transaction.currency == currency,
                Transaction.type == "expense",
                Transaction.transaction_date >= baseline_start,
                Transaction.transaction_date < end,
            )
            .group_by(Category.id, Category.name, month_key)
        )
    )

    current_by_cat: dict[uuid.UUID, tuple[str, Decimal]] = {}
    prior_by_cat: dict[uuid.UUID, tuple[str, Decimal]] = {}
    prior_months: set[str] = set()

    for category_id, name, row_month, amount in rows:
        if row_month == month:
            current_by_cat[category_id] = (name, amount)
        else:
            prior_months.add(row_month)
            prev_total = prior_by_cat.get(category_id, (name, ZERO))[1]
            prior_by_cat[category_id] = (name, prev_total + amount)

    candidates: list[DashboardInsight] = []

    if prior_months and current_by_cat:
        divisor = Decimal(len(prior_months))
        period_label = (
            "del mes pasado"
            if len(prior_months) == 1
            else f"de los últimos {len(prior_months)} meses"
        )
        best_spike: tuple[float, str, Decimal, Decimal] | None = None
        best_drop: tuple[float, str, Decimal, Decimal] | None = None

        for category_id, (name, current_amt) in current_by_cat.items():
            prior_sum = prior_by_cat.get(category_id, (name, ZERO))[1]
            if prior_sum <= ZERO:
                continue
            avg = prior_sum / divisor
            pct = round(float((current_amt - avg) / avg * 100), 1)
            if pct >= 20.0 and (best_spike is None or pct > best_spike[0]):
                best_spike = (pct, name, current_amt, current_amt - avg)
            if pct <= -20.0 and (best_drop is None or pct < best_drop[0]):
                best_drop = (pct, name, current_amt, avg - current_amt)

        if best_spike is not None:
            pct, name, _, diff = best_spike
            candidates.append(
                DashboardInsight(
                    id=f"spike-{month}",
                    kind="category_spike",
                    tone="warning",
                    title=f"Subió el gasto en {name}",
                    description=(
                        f"Este mes gastaste {pct:g}% más en {name} que tu promedio {period_label}."
                    ),
                    amount=diff.quantize(Decimal("0.01")),
                    percentage=pct,
                )
            )
        if best_drop is not None:
            pct, name, _, saved = best_drop
            abs_pct = abs(pct)
            candidates.append(
                DashboardInsight(
                    id=f"drop-{month}",
                    kind="category_drop",
                    tone="positive",
                    title=f"Bajaste gastos en {name}",
                    description=(
                        f"Llevás {abs_pct:g}% menos en {name} respecto "
                        f"a tu promedio {period_label}."
                    ),
                    amount=saved.quantize(Decimal("0.01")),
                    percentage=abs_pct,
                )
            )

    today = _argentina_today()
    year, month_number = (int(part) for part in month.split("-"))
    days_in_month = monthrange(year, month_number)[1]
    if month == f"{today.year:04d}-{today.month:02d}" and 3 <= today.day < days_in_month:
        budget_rows = list(
            await session.execute(
                select(Budget, Category)
                .join(Category, Budget.category_id == Category.id)
                .where(
                    Budget.user_id == user_id,
                    Budget.year == year,
                    Budget.month == month_number,
                    Budget.currency == currency,
                    Category.is_active.is_(True),
                )
            )
        )
        earliest_breach: tuple[int, str, Decimal] | None = None
        for budget, category in budget_rows:
            spent = current_by_cat.get(category.id, (category.name, ZERO))[1]
            if spent <= ZERO or spent >= budget.limit_amount:
                continue
            daily_rate = spent / Decimal(today.day)
            projected = daily_rate * Decimal(days_in_month)
            if projected > budget.limit_amount:
                breach_day = min(days_in_month, math.ceil(budget.limit_amount / daily_rate))
                if earliest_breach is None or breach_day < earliest_breach[0]:
                    earliest_breach = (breach_day, category.name, projected)

        if earliest_breach is not None:
            breach_day, name, projected = earliest_breach
            candidates.append(
                DashboardInsight(
                    id=f"pace-{month}",
                    kind="budget_pace",
                    tone="warning",
                    title=f"Ritmo alto en {name}",
                    description=(
                        f"Al ritmo actual, superarías tu presupuesto de {name} "
                        f"alrededor del día {breach_day}."
                    ),
                    amount=projected.quantize(Decimal("0.01")),
                    percentage=None,
                )
            )

    income, expense = await month_sums(session, user_id, start, end, currency)
    if expense > income:
        deficit = expense - income
        candidates.append(
            DashboardInsight(
                id=f"savings-{month}",
                kind="savings_rate",
                tone="alert",
                title="Gastos por encima de ingresos",
                description="Este mes tus egresos superan a tus ingresos acumulados.",
                amount=deficit.quantize(Decimal("0.01")),
                percentage=None,
            )
        )
    elif income > ZERO:
        rate = round(float((income - expense) / income * 100), 1)
        candidates.append(
            DashboardInsight(
                id=f"savings-{month}",
                kind="savings_rate",
                tone="positive" if rate >= 20.0 else "info",
                title=f"Tasa de ahorro del {rate:g}%",
                description=f"Estás reteniendo el {rate:g}% de tus ingresos de este mes.",
                amount=(income - expense).quantize(Decimal("0.01")),
                percentage=rate,
            )
        )

    total_current_expense = sum((amt for _, amt in current_by_cat.values()), ZERO)
    if total_current_expense > ZERO:
        top_name, top_amt = max(current_by_cat.values(), key=lambda pair: pair[1])
        share = round(float(top_amt / total_current_expense * 100), 1)
        candidates.append(
            DashboardInsight(
                id=f"top-{month}",
                kind="top_category",
                tone="info",
                title=f"Mayor gasto: {top_name}",
                description=f"{top_name} concentra el {share:g}% de tus gastos del mes.",
                amount=top_amt.quantize(Decimal("0.01")),
                percentage=share,
            )
        )

    candidates.sort(key=lambda item: _TONE_PRIORITY[item.tone])
    return DashboardInsightsOut(month=month, items=candidates[:4])
