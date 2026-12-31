"""Dashboard aggregation wire models (design D4).

Amounts are two-decimal strings via the house ``@field_serializer`` pattern
(change-04 ``TransactionOut``); variations and percentages are JSON numbers
(or ``null``); months are ``YYYY-MM`` strings; every key is snake_case.
"""

from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, field_serializer


class DashboardKpisOut(BaseModel):
    """BR-22 monthly KPIs plus the BR-23 variations (design D3/D4)."""

    month: str
    balance_total: Decimal
    active_accounts: int
    income: Decimal
    expense: Decimal
    savings: Decimal
    income_variation: float | None
    expense_variation: float | None
    savings_variation: float | None

    @field_serializer("balance_total", "income", "expense", "savings")
    def serialize_amount(self, value: Decimal) -> str:
        # D4: JSON amounts are two-decimal strings, never JSON floats.
        return f"{value:.2f}"


class EvolutionPoint(BaseModel):
    """One chronological month of the BR-24 series."""

    month: str
    income: Decimal
    expense: Decimal

    @field_serializer("income", "expense")
    def serialize_amount(self, value: Decimal) -> str:
        # D4: JSON amounts are two-decimal strings, never JSON floats.
        return f"{value:.2f}"


class DashboardEvolutionOut(BaseModel):
    month: str
    series: list[EvolutionPoint]


class CategoryDistributionItem(BaseModel):
    """One expense category's share of the selected month."""

    category_id: UUID
    name: str
    color: str
    icon_key: str
    amount: Decimal
    percentage: float

    @field_serializer("amount")
    def serialize_amount(self, value: Decimal) -> str:
        # D4: JSON amounts are two-decimal strings, never JSON floats.
        return f"{value:.2f}"


class DashboardCategoryDistributionOut(BaseModel):
    month: str
    items: list[CategoryDistributionItem]


InsightTone = Literal["positive", "warning", "alert", "info"]
InsightKind = Literal[
    "category_spike",
    "category_drop",
    "budget_pace",
    "savings_rate",
    "top_category",
]


class DashboardInsight(BaseModel):
    id: str
    kind: InsightKind
    tone: InsightTone
    title: str
    description: str
    amount: Decimal | None = None
    percentage: float | None = None

    @field_serializer("amount")
    def serialize_amount(self, value: Decimal | None) -> str | None:
        return f"{value:.2f}" if value is not None else None


class DashboardInsightsOut(BaseModel):
    month: str
    items: list[DashboardInsight]
