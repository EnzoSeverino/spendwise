"""user_profile

Revision ID: 0007_user_profile
Revises: 0006_transfers
Create Date: 2026-12-17 16:25:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0007_user_profile"
down_revision: Union[str, Sequence[str], None] = "0006_transfers"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add optional avatar_url to users."""
    op.add_column("users", sa.Column("avatar_url", sa.Text(), nullable=True))


def downgrade() -> None:
    """Remove avatar_url from users."""
    op.drop_column("users", "avatar_url")
