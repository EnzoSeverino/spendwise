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

from app.infrastructure.db.models.account import Account
from app.infrastructure.db.models.transaction import Transaction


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
    incoming_rows = await session.execute(
        select(
            Transaction.destination_account_id,
            func.coalesce(func.sum(Transaction.amount), 0),
        )
        .where(
            Transaction.user_id == user_id,
            Transaction.type == "transfer",
            Transaction.destination_account_id.is_not(None),
        )
        .group_by(Transaction.destination_account_id)
    )
    incoming = {
        account_id: amount for account_id, amount in incoming_rows if account_id is not None
    }
    zero = Decimal("0.00")
    return {
        account_id: current_balance + incoming.get(account_id, zero)
        for account_id, current_balance in rows
    }
