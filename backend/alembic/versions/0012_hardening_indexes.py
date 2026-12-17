"""hardening_indexes

Revision ID: 0012_hardening_indexes
Revises: 0011_refresh_google_oauth
Create Date: 2026-12-17 18:40:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0012_hardening_indexes"
down_revision: Union[str, Sequence[str], None] = "0011_refresh_google_oauth"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Enforce unique recurring runs per date and add recurring FK indexes."""
    op.drop_index("ix_transactions_recurring_rule_date", table_name="transactions")
    op.create_index(
        "ix_transactions_recurring_rule_date",
        "transactions",
        ["recurring_rule_id", "transaction_date"],
        unique=True,
        postgresql_where=sa.text("recurring_rule_id IS NOT NULL"),
    )
    op.create_index(
        "ix_recurring_rules_account_id", "recurring_rules", ["account_id"], unique=False
    )
    op.create_index(
        "ix_recurring_rules_category_id", "recurring_rules", ["category_id"], unique=False
    )


def downgrade() -> None:
    """Revert recurring FK indexes and restore non-unique recurring index."""
    op.drop_index("ix_recurring_rules_category_id", table_name="recurring_rules")
    op.drop_index("ix_recurring_rules_account_id", table_name="recurring_rules")
    op.drop_index("ix_transactions_recurring_rule_date", table_name="transactions")
    op.create_index(
        "ix_transactions_recurring_rule_date",
        "transactions",
        ["recurring_rule_id", "transaction_date"],
        unique=False,
    )
