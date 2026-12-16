"""budgets

Revision ID: 0005_budgets
Revises: 0004_transactions
Create Date: 2026-12-16 18:30:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = '0005_budgets'
down_revision: Union[str, Sequence[str], None] = '0004_transactions'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'budgets',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('category_id', sa.Uuid(), nullable=False),
        sa.Column('year', sa.Integer(), nullable=False),
        sa.Column('month', sa.Integer(), nullable=False),
        sa.Column('limit_amount', sa.NUMERIC(precision=12, scale=2), nullable=False),
        sa.Column('currency', sa.String(length=3), server_default='ARS', nullable=False),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.Column(
            'updated_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.CheckConstraint('month BETWEEN 1 AND 12', name='ck_budgets_month'),
        # BR-02: a budget limit is strictly positive.
        sa.CheckConstraint('limit_amount > 0', name='ck_budgets_limit_amount'),
        # BR-20: one budget per category and month.
        sa.UniqueConstraint(
            'user_id', 'category_id', 'year', 'month', name='uq_budgets_user_category_period'
        ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.ForeignKeyConstraint(['category_id'], ['categories.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_budgets_user_id'), 'budgets', ['user_id'], unique=False)
    # Month-scoped listing.
    op.create_index(
        'ix_budgets_user_period',
        'budgets',
        ['user_id', 'year', 'month'],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_budgets_user_period', table_name='budgets')
    op.drop_index(op.f('ix_budgets_user_id'), table_name='budgets')
    op.drop_table('budgets')
