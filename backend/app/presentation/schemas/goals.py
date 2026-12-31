from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_serializer, field_validator

from app.domain.catalogs import GOAL_ICON_KEYS, HEX_COLOR_PATTERN
from app.presentation.schemas.account import CurrencyCode

GoalStatus = Literal["in_progress", "completed", "overdue"]
GoalContributionKind = Literal["deposit", "withdraw"]


class GoalInput(BaseModel):
    """Create/update payload for a savings goal."""

    model_config = ConfigDict(extra="forbid")

    name: str
    target_amount: Decimal = Field(max_digits=12, decimal_places=2)
    current_amount: Decimal = Field(default=Decimal("0.00"), max_digits=12, decimal_places=2)
    currency: CurrencyCode = "ARS"
    target_date: date | None = None
    icon_key: str = "piggy-bank"
    color: str = Field(default="#4648D4", pattern=HEX_COLOR_PATTERN)
    notes: str | None = Field(default=None, max_length=255)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed or len(trimmed) > 100:
            raise ValueError("El nombre de la meta debe tener entre 1 y 100 caracteres")
        return trimmed

    @field_validator("icon_key")
    @classmethod
    def validate_icon_key(cls, value: str) -> str:
        if value not in GOAL_ICON_KEYS:
            raise ValueError("Ícono de meta no permitido")
        return value

    @field_validator("notes")
    @classmethod
    def normalize_notes(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None


class GoalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    target_amount: Decimal
    current_amount: Decimal
    remaining_amount: Decimal
    percentage: float
    status: GoalStatus
    currency: str
    target_date: date | None
    icon_key: str
    color: str
    notes: str | None
    monthly_suggested: Decimal | None
    contributions_count: int

    @field_serializer("target_amount", "current_amount", "remaining_amount", "monthly_suggested")
    def serialize_amounts(self, value: Decimal | None) -> str | None:
        if value is None:
            return None
        return f"{value:.2f}"


class GoalContributionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    amount: Decimal = Field(max_digits=12, decimal_places=2)
    kind: GoalContributionKind = "deposit"
    contribution_date: date | None = None
    note: str | None = Field(default=None, max_length=160)

    @field_validator("note")
    @classmethod
    def normalize_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None


class GoalContributionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    goal_id: UUID
    kind: GoalContributionKind
    amount: Decimal
    contribution_date: date
    note: str | None
    created_at: datetime

    @field_serializer("amount")
    def serialize_amount(self, value: Decimal) -> str:
        return f"{value:.2f}"


class GoalContributionResponse(BaseModel):
    goal: GoalOut
    contribution: GoalContributionOut
