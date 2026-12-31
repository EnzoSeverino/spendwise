from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_serializer, field_validator

from app.domain.catalogs import ACCOUNT_ICON_KEYS

AccountType = Literal["cash", "bank", "wallet", "card"]
CurrencyCode = Literal["ARS", "USD"]


def _icon_key_in_catalog(value: str) -> str:
    if value not in ACCOUNT_ICON_KEYS:
        raise ValueError("icon_key fuera del catálogo permitido")
    return value


class AccountIn(BaseModel):
    """Creation payload: name, validated identity, currency, and non-negative balance."""

    name: str = Field(min_length=1, max_length=100)
    type: AccountType
    icon_key: str
    initial_balance: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    currency: CurrencyCode = "ARS"

    @field_validator("name", mode="before")
    @classmethod
    def _strip_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("icon_key")
    @classmethod
    def icon_key_allowed(cls, value: str) -> str:
        return _icon_key_in_catalog(value)


class AccountUpdateIn(AccountIn):
    """Full update payload: same fields and validation as creation (design D4)."""


class AccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    type: AccountType
    icon_key: str
    initial_balance: Decimal
    current_balance: Decimal
    currency: str
    is_active: bool

    @field_serializer("initial_balance", "current_balance")
    def serialize_amounts(self, value: Decimal) -> str:
        # D2: JSON amounts are two-decimal strings, never JSON floats.
        return f"{value:.2f}"
