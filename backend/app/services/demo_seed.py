"""Lazy, idempotent creation of the shared demo account (D7).

The create branch seeds the demo user's starter data (default categories and
the three representative accounts) in the same transaction as the user row.
Changes 04-06 extend this function with demo transactions and budgets as those
models arrive.
"""

import secrets

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.catalogs import DEMO_ACCOUNTS
from app.core.security import hash_password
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
    await session.commit()
    await session.refresh(user)
    return user
