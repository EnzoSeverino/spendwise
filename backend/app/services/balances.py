"""Balance computation seam (design D7).

``current_balances`` is the single authority for "what is this account worth".
Since change 04 it derives every balance with the BR-08 aggregation: the
account's ``initial_balance`` plus its income movements minus its expense
movements. Balances are computed, never stored, and cover active and archived
accounts alike (BR-10 keeps archived accounts in historical calculations).
"""

import uuid
from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.account import Account
from app.models.transaction import Transaction


async def current_balances(session: AsyncSession, user_id: uuid.UUID) -> dict[uuid.UUID, Decimal]:
    """Return the current balance of every account owned by ``user_id``."""
    movement_effect = case(
        (Transaction.type == "income", Transaction.amount),
        else_=-Transaction.amount,
    )
    rows = await session.execute(
        select(
            Account.id,
            (Account.initial_balance + func.coalesce(func.sum(movement_effect), 0)).label(
                "current_balance"
            ),
        )
        .outerjoin(
            Transaction,
            (Transaction.account_id == Account.id) & (Transaction.user_id == user_id),
        )
        .where(Account.user_id == user_id)
        .group_by(Account.id, Account.initial_balance)
    )
    return {account_id: current_balance for account_id, current_balance in rows}
