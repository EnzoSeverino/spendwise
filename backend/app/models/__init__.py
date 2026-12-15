"""SQLAlchemy models for SpendWise.

``Base`` is the single declarative base shared by every model; Alembic's
``target_metadata`` points at ``Base.metadata`` for autogenerate support.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


from app.models.user import User  # noqa: E402  (import after Base to register the model)

__all__ = ["Base", "User"]
