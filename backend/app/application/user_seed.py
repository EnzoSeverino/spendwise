"""Starter data for new users (BR-13, design D6).

Called between the user ``flush`` and the single ``commit`` of registration, so
a user row can never exist half-seeded. ``accounts=None`` seeds the BR-13
"Efectivo" starter account; the demo seed passes ``DEMO_ACCOUNTS`` instead,
which already carries its own "Efectivo" balance.
"""

from collections.abc import Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.catalogs import DEFAULT_CATEGORIES, STARTER_ACCOUNT, AccountSeed
from app.infrastructure.db.models.account import Account
from app.infrastructure.db.models.category import Category
from app.infrastructure.db.models.user import User


async def seed_starter_data(
    session: AsyncSession,
    user: User,
    *,
    accounts: Sequence[AccountSeed] | None = None,
) -> None:
    """Add the default category set plus the starter accounts for ``user``."""
    for seed in DEFAULT_CATEGORIES:
        session.add(
            Category(
                user_id=user.id,
                name=seed.name,
                type=seed.type,
                icon_key=seed.icon_key,
                color=seed.color,
            )
        )

    for seed in (STARTER_ACCOUNT,) if accounts is None else accounts:
        session.add(
            Account(
                user_id=user.id,
                name=seed.name,
                type=seed.type,
                icon_key=seed.icon_key,
                initial_balance=seed.initial_balance,
                currency=seed.currency,
            )
        )
