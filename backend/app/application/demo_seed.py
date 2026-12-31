"""Lazy, idempotent creation of the shared demo account (D7).

The create branch seeds the demo user's starter data — default categories,
the three representative accounts, the deterministic multi-month transaction
history (since change 04), and the current-month budgets covering the three
alert states (since change 06) — in the same transaction as the user row. The
SELECT-first guard keeps the function idempotent by construction.
"""

import secrets
from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.user_seed import seed_starter_data
from app.core.security import hash_password_async
from app.domain.catalogs import (
    DEMO_ACCOUNTS,
    DEMO_BUDGETS,
    DEMO_GOALS,
    DEMO_RECURRING_RULES,
    DEMO_TRANSACTIONS,
)
from app.infrastructure.db.models.account import Account
from app.infrastructure.db.models.budget import Budget
from app.infrastructure.db.models.category import Category
from app.infrastructure.db.models.goal import GoalContribution, SavingsGoal
from app.infrastructure.db.models.recurring import RecurringRule
from app.infrastructure.db.models.transaction import Transaction
from app.infrastructure.db.models.user import User

DEMO_EMAIL = "demo@spendwise.app"
DEMO_FULL_NAME = "Cuenta Demo"
ARGENTINA_TZ = timezone(timedelta(hours=-3))


def _argentina_today() -> date:
    """Return today's calendar date in Argentina (UTC-3, no DST)."""
    return datetime.now(ARGENTINA_TZ).date()


async def get_or_create_demo_user(session: AsyncSession) -> User:
    """Return the shared demo user, creating it idempotently on first use."""
    existing = await session.scalars(select(User).where(User.is_demo.is_(True)))
    user = existing.first()
    if user is not None:
        return user

    # Random never-usable password: the demo account is reachable only through
    # the demo endpoint, never through /api/auth/login.
    user = User(
        email=DEMO_EMAIL,
        password_hash=await hash_password_async(secrets.token_urlsafe(32)),
        full_name=DEMO_FULL_NAME,
        is_demo=True,
    )
    session.add(user)
    try:
        # D7: starter data rides the same transaction as the user row; if a
        # concurrent first request wins the unique-email race, roll back and
        # return the committed demo user.
        await session.flush()
        await seed_starter_data(session, user, accounts=DEMO_ACCOUNTS)
        await _seed_demo_transactions(session, user)
        await _seed_demo_budgets(session, user)
        await _seed_demo_goals(session, user)
        await _seed_demo_recurring(session, user)
        await session.commit()
    except IntegrityError:
        await session.rollback()
        existing = await session.scalars(select(User).where(User.is_demo.is_(True)))
        race_winner = existing.first()
        if race_winner is not None:
            return race_winner
        raise
    await session.refresh(user)
    return user


def _seed_date(today: date, months_ago: int, day: int) -> date:
    """Move ``today`` back ``months_ago`` months, clamping the day to the month's
    length (design D9) and never exceeding ``today.day`` in the current month."""
    month_index = today.month - 1 - months_ago
    year = today.year + month_index // 12
    month = month_index % 12 + 1
    max_day = today.day if months_ago == 0 else monthrange(year, month)[1]
    return date(year, month, min(day, max_day))


async def _seed_demo_transactions(session: AsyncSession, user: User) -> None:
    """Insert ``DEMO_TRANSACTIONS``, resolving names to ids in this same
    transaction (design D9); no randomness, a reproducible catalog."""
    accounts = {
        account.name: (account.id, account.currency)
        for account in await session.scalars(select(Account).where(Account.user_id == user.id))
    }
    categories = {
        category.name: category.id
        for category in await session.scalars(
            select(Category).where(Category.user_id == user.id)
        )
    }
    today = _argentina_today()
    for seed in DEMO_TRANSACTIONS:
        account_id, account_currency = accounts[seed.account]
        session.add(
            Transaction(
                user_id=user.id,
                account_id=account_id,
                category_id=categories[seed.category],
                type=seed.type,
                amount=Decimal(seed.amount),
                currency=account_currency,
                transaction_date=_seed_date(today, seed.months_ago, seed.day),
                description=seed.description,
            )
        )


async def _seed_demo_budgets(session: AsyncSession, user: User) -> None:
    """Insert ``DEMO_BUDGETS`` for the current month (design D6), resolving
    category names to ids in this same transaction; limits are calibrated
    against the deterministic month-0 spends so all three alert states show."""
    categories = {
        category.name: category.id
        for category in await session.scalars(
            select(Category).where(Category.user_id == user.id)
        )
    }
    today = _argentina_today()
    for seed in DEMO_BUDGETS:
        period = _seed_date(today, seed.months_ago, 1)
        session.add(
            Budget(
                user_id=user.id,
                category_id=categories[seed.category],
                year=period.year,
                month=period.month,
                limit_amount=Decimal(seed.limit),
            )
        )


def _future_date(today: date, months_ahead: int) -> date:
    month_index = today.month - 1 + months_ahead
    year = today.year + month_index // 12
    month = month_index % 12 + 1
    return date(year, month, min(today.day, monthrange(year, month)[1]))


async def _seed_demo_goals(session: AsyncSession, user: User) -> None:
    """Insert ``DEMO_GOALS`` and representative contributions in this transaction."""
    today = _argentina_today()
    seeded_goals: list[SavingsGoal] = []
    for seed in DEMO_GOALS:
        goal = SavingsGoal(
            user_id=user.id,
            name=seed.name,
            target_amount=Decimal(seed.target_amount),
            current_amount=Decimal(seed.current_amount),
            target_date=(
                _future_date(today, seed.months_ahead) if seed.months_ahead is not None else None
            ),
            icon_key=seed.icon_key,
            color=seed.color,
            notes=seed.notes,
        )
        session.add(goal)
        seeded_goals.append(goal)

    await session.flush()
    first_goal = seeded_goals[0]
    session.add(
        GoalContribution(
            goal_id=first_goal.id,
            user_id=user.id,
            kind="deposit",
            amount=Decimal("620000.00"),
            contribution_date=_seed_date(today, 2, 10),
            note="Reserva inicial",
        )
    )
    session.add(
        GoalContribution(
            goal_id=first_goal.id,
            user_id=user.id,
            kind="deposit",
            amount=Decimal("400000.00"),
            contribution_date=_seed_date(today, 1, 12),
            note="Aporte mensual",
        )
    )


async def _seed_demo_recurring(session: AsyncSession, user: User) -> None:
    """Insert ``DEMO_RECURRING_RULES`` resolving account and category names."""
    accounts = {
        account.name: account.id
        for account in await session.scalars(select(Account).where(Account.user_id == user.id))
    }
    categories = {
        category.name: category.id
        for category in await session.scalars(
            select(Category).where(Category.user_id == user.id)
        )
    }
    today = _argentina_today()
    for seed in DEMO_RECURRING_RULES:
        session.add(
            RecurringRule(
                user_id=user.id,
                account_id=accounts[seed.account],
                category_id=categories[seed.category],
                type=seed.type,
                amount=Decimal(seed.amount),
                description=seed.description,
                frequency=seed.frequency,
                next_run_date=today + timedelta(days=seed.days_ahead),
            )
        )
