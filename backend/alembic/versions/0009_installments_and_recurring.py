"""installments_and_recurring

Revision ID: 0009_installments_and_recurring
Revises: 0008_savings_goals
Create Date: 2026-12-17 17:05:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0009_installments_and_recurring"
down_revision: Union[str, Sequence[str], None] = "0008_savings_goals"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create recurring_rules and extend transactions with installments and recurring refs."""
    op.create_table(
        "recurring_rules",
        sa.Column(
            "id",
            sa.Uuid(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("user_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("account_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("category_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("type", sa.String(length=10), nullable=False),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column(
            "currency",
            sa.String(length=3),
            server_default=sa.text("'ARS'"),
            nullable=False,
        ),
        sa.Column("description", sa.String(length=140), nullable=False),
        sa.Column("frequency", sa.String(length=16), nullable=False),
        sa.Column("next_run_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column(
            "is_active",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
        sa.Column("last_generated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("amount > 0", name="ck_recurring_rules_amount_positive"),
        sa.CheckConstraint("type IN ('expense', 'income')", name="ck_recurring_rules_type"),
        sa.CheckConstraint(
            "frequency IN ('weekly', 'biweekly', 'monthly', 'yearly')",
            name="ck_recurring_rules_frequency",
        ),
        sa.ForeignKeyConstraint(["account_id"], ["accounts.id"]),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_recurring_rules_user_active_next",
        "recurring_rules",
        ["user_id", "is_active", "next_run_date"],
        unique=False,
    )

    op.add_column(
        "transactions",
        sa.Column("installment_group_id", sa.Uuid(as_uuid=True), nullable=True),
    )
    op.add_column(
        "transactions",
        sa.Column("installment_number", sa.SmallInteger(), nullable=True),
    )
    op.add_column(
        "transactions",
        sa.Column("installment_total", sa.SmallInteger(), nullable=True),
    )
    op.add_column(
        "transactions",
        sa.Column("recurring_rule_id", sa.Uuid(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_transactions_recurring_rule_id",
        "transactions",
        "recurring_rules",
        ["recurring_rule_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_check_constraint(
        "ck_transactions_installments_valid",
        "transactions",
        "(installment_group_id IS NULL AND installment_number IS NULL "
        "AND installment_total IS NULL) OR "
        "(installment_group_id IS NOT NULL AND installment_total >= 2 "
        "AND installment_number >= 1 AND installment_number <= installment_total)",
    )
    op.create_index(
        "ix_transactions_installment_group",
        "transactions",
        ["installment_group_id"],
        unique=False,
    )
    op.create_index(
        "ix_transactions_recurring_rule_date",
        "transactions",
        ["recurring_rule_id", "transaction_date"],
        unique=False,
    )


def downgrade() -> None:
    """Drop transaction installment/recurring links and recurring_rules table."""
    op.drop_index("ix_transactions_recurring_rule_date", table_name="transactions")
    op.drop_index("ix_transactions_installment_group", table_name="transactions")
    op.drop_constraint("ck_transactions_installments_valid", "transactions", type_="check")
    op.drop_constraint("fk_transactions_recurring_rule_id", "transactions", type_="foreignkey")
    op.drop_column("transactions", "recurring_rule_id")
    op.drop_column("transactions", "installment_total")
    op.drop_column("transactions", "installment_number")
    op.drop_column("transactions", "installment_group_id")

    op.drop_index("ix_recurring_rules_user_active_next", table_name="recurring_rules")
    op.drop_table("recurring_rules")
