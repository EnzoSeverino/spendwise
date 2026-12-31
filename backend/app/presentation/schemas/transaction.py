from datetime import date
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_serializer

from app.presentation.schemas.category import CategoryType

TransactionType = Literal["income", "expense", "transfer"]


class TransactionIn(BaseModel):
    """Creation payload: type, positive ARS amount, date, and validated refs."""

    type: TransactionType
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    transaction_date: date
    account_id: UUID
    category_id: UUID | None = None
    destination_account_id: UUID | None = None
    description: str | None = Field(default=None, max_length=140)
    installments: int = Field(default=1, ge=1, le=60)
    amount_is_total: bool = False


class TransactionUpdateIn(BaseModel):
    """Full update payload: single-row fields without installment generation (design D4)."""

    model_config = ConfigDict(extra="forbid")

    type: TransactionType
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    transaction_date: date
    account_id: UUID
    category_id: UUID | None = None
    destination_account_id: UUID | None = None
    description: str | None = Field(default=None, max_length=140)


class AccountRef(BaseModel):
    """Account display identity embedded in each transaction (design D6)."""

    id: UUID
    name: str
    icon_key: str


class CategoryRef(BaseModel):
    """Category display identity embedded in each transaction (design D6)."""

    id: UUID
    name: str
    type: CategoryType
    color: str
    icon_key: str


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    type: TransactionType
    amount: Decimal
    currency: str
    transaction_date: date
    description: str | None
    account: AccountRef
    destination_account: AccountRef | None = None
    category: CategoryRef | None = None
    installment_group_id: UUID | None = None
    installment_number: int | None = None
    installment_total: int | None = None
    recurring_rule_id: UUID | None = None

    @field_serializer("amount")
    def serialize_amount(self, value: Decimal) -> str:
        # D2: JSON amounts are two-decimal strings, never JSON floats.
        return f"{value:.2f}"


class TransactionPageOut(BaseModel):
    items: list[TransactionOut]
    total: int
    page: int
    page_size: int
