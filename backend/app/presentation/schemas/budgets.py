from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_serializer

from app.domain.dates import MONTH_PATTERN
from app.presentation.schemas.account import CurrencyCode

BudgetStatus = Literal["ok", "warning", "exceeded"]


class BudgetInput(BaseModel):
    """Create/update payload: category, ``YYYY-MM`` month, and a positive ARS limit.

    Create and update share this model (design D4); the limit's positivity is
    a router-level check so the documented validation order holds.
    """

    model_config = ConfigDict(extra="forbid")

    category_id: UUID
    month: str = Field(pattern=MONTH_PATTERN)
    limit_amount: Decimal = Field(max_digits=12, decimal_places=2)
    currency: CurrencyCode = "ARS"


class BudgetCategoryRef(BaseModel):
    """Category display identity embedded in each budget (design D2)."""

    id: UUID
    name: str
    color: str
    icon_key: str
    is_active: bool


class BudgetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    month: str
    category: BudgetCategoryRef
    limit_amount: Decimal
    spent_amount: Decimal
    percentage: float
    status: BudgetStatus
    currency: str

    @field_serializer("limit_amount", "spent_amount")
    def serialize_amounts(self, value: Decimal) -> str:
        # D2: JSON amounts are two-decimal strings, never JSON floats.
        return f"{value:.2f}"


class BudgetCopyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    month: str = Field(pattern=MONTH_PATTERN)


class BudgetCopyOut(BaseModel):
    created: list[BudgetOut]
    skipped: int
