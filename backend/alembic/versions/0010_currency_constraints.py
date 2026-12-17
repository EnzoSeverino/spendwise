"""currency_constraints

Revision ID: 0010_currency_constraints
Revises: 0009_installments_and_recurring
Create Date: 2026-12-17 17:15:00.000000

"""
from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0010_currency_constraints"
down_revision: Union[str, Sequence[str], None] = "0009_installments_and_recurring"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Enforce ARS/USD check constraints and add currency-scoped transaction index."""
    op.create_check_constraint(
        "ck_accounts_currency_valid", "accounts", "currency IN ('ARS', 'USD')"
    )
    op.create_check_constraint(
        "ck_transactions_currency_valid", "transactions", "currency IN ('ARS', 'USD')"
    )
    op.create_check_constraint(
        "ck_budgets_currency_valid", "budgets", "currency IN ('ARS', 'USD')"
    )
    op.create_check_constraint(
        "ck_savings_goals_currency_valid", "savings_goals", "currency IN ('ARS', 'USD')"
    )
    op.create_check_constraint(
        "ck_recurring_rules_currency_valid", "recurring_rules", "currency IN ('ARS', 'USD')"
    )
    op.create_index(
        "ix_transactions_user_currency_date",
        "transactions",
        ["user_id", "currency", "transaction_date"],
        unique=False,
    )


def downgrade() -> None:
    """Drop currency-scoped transaction index and currency check constraints."""
    op.drop_index("ix_transactions_user_currency_date", table_name="transactions")
    op.drop_constraint("ck_recurring_rules_currency_valid", "recurring_rules", type_="check")
    op.drop_constraint("ck_savings_goals_currency_valid", "savings_goals", type_="check")
    op.drop_constraint("ck_budgets_currency_valid", "budgets", type_="check")
    op.drop_constraint("ck_transactions_currency_valid", "transactions", type_="check")
    op.drop_constraint("ck_accounts_currency_valid", "accounts", type_="check")
