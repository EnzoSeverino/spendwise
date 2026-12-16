"""Lazy, idempotent creation of the shared demo account (D7).

The create branch seeds the demo user's starter data — default categories,
the three representative accounts, the deterministic multi-month transaction
history (since change 04), and the current-month budgets covering the three
alert states (since change 06) — in the same transaction as the user row. The
SELECT-first guard keeps the function idempotent by construction.
"""

import secrets
from calendar import monthrange
from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.catalogs import DEMO_ACCOUNTS, DEMO_BUDGETS, DEMO_TRANSACTIONS
from app.core.security import hash_password
from app.models.account import Account
from app.models.budget import Budget
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User
from app.services.user_seed import seed_starter_data

DEMO_EMAIL = "demo@spendwise.app"
DEMO_FULL_NAME = "Cuenta Demo"


async def get_or_create_demo_user(session: AsyncSession) -> User:
    """Return the shared demo user, creating it on first use."""
    existing = await session.scalars(select(User).where(User.is_demo.is_(True)))
    user = existing.first()
    if user is not None:
        return user

    # Random never-usable password: the demo account is reachable only through
    # the demo endpoint, never through /api/auth/login.
    user = User(
        email=DEMO_EMAIL,
        password_hash=hash_password(secrets.token_urlsafe(32)),
        full_name=DEMO_FULL_NAME,
        is_demo=True,
    )
    session.add(user)
    # D7: starter data rides the same transaction as the user row; the
    # SELECT-first guard above keeps the function idempotent by construction.
    await session.flush()
    await seed_starter_data(session, user, accounts=DEMO_ACCOUNTS)
    await _seed_demo_transactions(session, user)
    await _seed_demo_budgets(session, user)
    await session.commit()
    await session.refresh(user)
    return user


def _seed_date(today: date, months_ago: int, day: int) -> date:
    """Move ``today`` back ``months_ago`` months, clamping the day to the month's
    length (design D9) — e.g. day 30 lands on Feb 28."""
    month_index = today.month - 1 - months_ago
    year = today.year + month_index // 12
    month = month_index % 12 + 1
    return date(year, month, min(day, monthrange(year, month)[1]))


async def _seed_demo_transactions(session: AsyncSession, user: User) -> None:
    """Insert ``DEMO_TRANSACTIONS``, resolving names to ids in this same
    transaction (design D9); no randomness, a reproducible catalog."""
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
    today = date.today()
    for seed in DEMO_TRANSACTIONS:
        session.add(
            Transaction(
                user_id=user.id,
                account_id=accounts[seed.account],
                category_id=categories[seed.category],
                type=seed.type,
                amount=Decimal(seed.amount),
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
    today = date.today()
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
