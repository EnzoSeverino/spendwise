"""transfers

Revision ID: 0006_transfers
Revises: 0005_budgets
Create Date: 2026-12-17 15:55:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0006_transfers"
down_revision: Union[str, Sequence[str], None] = "0005_budgets"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Support atomic account-to-account transfers in transactions."""
    op.alter_column("transactions", "category_id", existing_type=sa.Uuid(), nullable=True)
    op.add_column("transactions", sa.Column("destination_account_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_transactions_destination_account_id_accounts",
        "transactions",
        "accounts",
        ["destination_account_id"],
        ["id"],
    )
    op.drop_constraint("ck_transactions_type", "transactions", type_="check")
    op.create_check_constraint(
        "ck_transactions_type",
        "transactions",
        "type IN ('income', 'expense', 'transfer')",
    )
    op.create_check_constraint(
        "ck_transactions_transfer_shape",
        "transactions",
        "(type = 'transfer' AND category_id IS NULL "
        "AND destination_account_id IS NOT NULL AND destination_account_id <> account_id) "
        "OR (type IN ('income', 'expense') "
        "AND category_id IS NOT NULL AND destination_account_id IS NULL)",
    )
    op.create_index(
        "ix_transactions_user_dest_account",
        "transactions",
        ["user_id", "destination_account_id"],
        unique=False,
        postgresql_where=sa.text("destination_account_id IS NOT NULL"),
    )


def downgrade() -> None:
    """Revert transfer support on transactions."""
    op.drop_index("ix_transactions_user_dest_account", table_name="transactions")
    op.drop_constraint("ck_transactions_transfer_shape", "transactions", type_="check")
    op.drop_constraint("ck_transactions_type", "transactions", type_="check")
    op.create_check_constraint(
        "ck_transactions_type",
        "transactions",
        "type IN ('income', 'expense')",
    )
    op.drop_constraint(
        "fk_transactions_destination_account_id_accounts",
        "transactions",
        type_="foreignkey",
    )
    op.drop_column("transactions", "destination_account_id")
    op.alter_column("transactions", "category_id", existing_type=sa.Uuid(), nullable=False)
