"""Balance computation seam (design D5).

``current_balances`` is the single authority for "what is this account worth".
This change derives it from ``initial_balance`` only — no movements can exist
before the transactions table arrives in change 04, which replaces this body
with the BR-08 aggregation without touching callers or the API contract.
"""

import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.account import Account


async def current_balances(session: AsyncSession, user_id: uuid.UUID) -> dict[uuid.UUID, Decimal]:
    """Return the current balance of every account owned by ``user_id``."""
    rows = await session.execute(
        select(Account.id, Account.initial_balance).where(Account.user_id == user_id)
    )
    return {account_id: initial_balance for account_id, initial_balance in rows}
