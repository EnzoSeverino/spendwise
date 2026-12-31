"""SQLAlchemy models for SpendWise.

``Base`` is the single declarative base shared by every model; Alembic's
``target_metadata`` points at ``Base.metadata`` for autogenerate support.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


from app.infrastructure.db.models.account import Account  # noqa: E402  (import after Base to register the model)
from app.infrastructure.db.models.budget import Budget  # noqa: E402
from app.infrastructure.db.models.category import Category  # noqa: E402
from app.infrastructure.db.models.goal import GoalContribution, SavingsGoal  # noqa: E402
from app.infrastructure.db.models.recurring import RecurringRule  # noqa: E402
from app.infrastructure.db.models.refresh_token import RefreshToken  # noqa: E402
from app.infrastructure.db.models.transaction import Transaction  # noqa: E402
from app.infrastructure.db.models.user import User  # noqa: E402

__all__ = [
    "Account",
    "Base",
    "Budget",
    "Category",
    "GoalContribution",
    "RecurringRule",
    "RefreshToken",
    "SavingsGoal",
    "Transaction",
    "User",
]
