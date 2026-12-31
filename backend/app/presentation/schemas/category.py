from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.domain.catalogs import CATEGORY_ICON_KEYS, HEX_COLOR_RE

CategoryType = Literal["expense", "income"]


def _icon_key_in_catalog(value: str) -> str:
    if value not in CATEGORY_ICON_KEYS:
        raise ValueError("icon_key fuera del catálogo permitido")
    return value


def _color_is_hex(value: str) -> str:
    if not HEX_COLOR_RE.match(value):
        raise ValueError("color debe ser un hex #RRGGBB")
    return value


class CategoryIn(BaseModel):
    """Creation payload: name, fixed type, color, and a catalog icon."""

    name: str = Field(min_length=1, max_length=100)
    type: CategoryType
    color: str
    icon_key: str

    @field_validator("name", mode="before")
    @classmethod
    def _strip_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("icon_key")
    @classmethod
    def icon_key_allowed(cls, value: str) -> str:
        return _icon_key_in_catalog(value)

    @field_validator("color")
    @classmethod
    def color_allowed(cls, value: str) -> str:
        return _color_is_hex(value)


class CategoryUpdateIn(BaseModel):
    """Update payload: name/color/icon_key only.

    A category's type is fixed after creation, so an update carrying a ``type``
    is rejected with 422 (extra="forbid") instead of being silently ignored.
    """

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=100)
    color: str
    icon_key: str

    @field_validator("name", mode="before")
    @classmethod
    def _strip_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("icon_key")
    @classmethod
    def icon_key_allowed(cls, value: str) -> str:
        return _icon_key_in_catalog(value)

    @field_validator("color")
    @classmethod
    def color_allowed(cls, value: str) -> str:
        return _color_is_hex(value)


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    type: CategoryType
    color: str
    icon_key: str
    is_active: bool
