from datetime import date
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_serializer, field_validator

from app.presentation.schemas.transaction import AccountRef, CategoryRef, TransactionOut

RecurringFrequency = Literal["weekly", "biweekly", "monthly", "yearly"]
RecurringType = Literal["expense", "income"]


class RecurringRuleIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: RecurringType
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    description: str
    account_id: UUID
    category_id: UUID
    frequency: RecurringFrequency
    next_run_date: date
    end_date: date | None = None

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed or len(trimmed) > 140:
            raise ValueError("La descripción debe tener entre 1 y 140 caracteres")
        return trimmed


class RecurringRuleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    type: RecurringType
    amount: Decimal
    currency: str
    description: str
    frequency: RecurringFrequency
    next_run_date: date
    end_date: date | None
    is_active: bool
    due_count: int
    monthly_equivalent: Decimal
    account: AccountRef
    category: CategoryRef

    @field_serializer("amount", "monthly_equivalent")
    def serialize_amounts(self, value: Decimal) -> str:
        return f"{value:.2f}"


class RecurringMaterializeOut(BaseModel):
    generated: int
    rules_processed: int


class RecurringRunOut(BaseModel):
    rule: RecurringRuleOut
    transaction: TransactionOut
