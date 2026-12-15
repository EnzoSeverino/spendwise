"""accounts and categories

Revision ID: 0003_accounts_and_categories
Revises: 0002_users
Create Date: 2026-12-15 21:10:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = '0003_accounts_and_categories'
down_revision: Union[str, Sequence[str], None] = '0002_users'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'accounts',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('type', sa.String(length=10), nullable=False),
        sa.Column('icon_key', sa.String(length=50), nullable=False),
        sa.Column(
            'initial_balance',
            sa.NUMERIC(precision=12, scale=2),
            server_default=sa.text('0'),
            nullable=False,
        ),
        sa.Column('currency', sa.String(length=3), server_default='ARS', nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False),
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
        sa.CheckConstraint("type IN ('cash', 'bank', 'wallet', 'card')", name='ck_accounts_type'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_accounts_user_id'), 'accounts', ['user_id'], unique=False)
    # BR-11: active account names are unique per user, case-insensitively.
    op.create_index(
        'ix_accounts_owner_active_name',
        'accounts',
        ['user_id', sa.text('lower(name)')],
        unique=True,
        postgresql_where=sa.text('is_active'),
    )

    op.create_table(
        'categories',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('type', sa.String(length=10), nullable=False),
        sa.Column('color', sa.String(length=7), nullable=False),
        sa.Column('icon_key', sa.String(length=50), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False),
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
        sa.CheckConstraint("type IN ('expense', 'income')", name='ck_categories_type'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_categories_user_id'), 'categories', ['user_id'], unique=False)
    # BR-15: active category names are unique per user and type, case-insensitively.
    op.create_index(
        'ix_categories_owner_active_name_type',
        'categories',
        ['user_id', sa.text('lower(name)'), 'type'],
        unique=True,
        postgresql_where=sa.text('is_active'),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_categories_owner_active_name_type', table_name='categories')
    op.drop_index(op.f('ix_categories_user_id'), table_name='categories')
    op.drop_table('categories')
    op.drop_index('ix_accounts_owner_active_name', table_name='accounts')
    op.drop_index(op.f('ix_accounts_user_id'), table_name='accounts')
    op.drop_table('accounts')
