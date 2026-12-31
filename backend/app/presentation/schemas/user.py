import re
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

_AVATAR_DATA_RE = re.compile(r"^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$")
_MAX_AVATAR_LENGTH = 140_000


def _check_bcrypt_byte_limit(value: str) -> str:
    if len(value.encode("utf-8")) > 72:
        raise ValueError("La contraseña no puede superar los 72 bytes")
    return value


def _validate_avatar_url(value: str | None) -> str | None:
    if value is None:
        return None
    trimmed = value.strip()
    if trimmed == "":
        return None
    if len(trimmed) > _MAX_AVATAR_LENGTH:
        raise ValueError("La imagen supera el tamaño máximo permitido")
    if _AVATAR_DATA_RE.match(trimmed):
        return trimmed
    if (
        trimmed.startswith("https://")
        and len(trimmed) <= 2048
        and not any(c.isspace() for c in trimmed)
    ):
        return trimmed
    raise ValueError("Formato de imagen no permitido")


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=1, max_length=255)
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("full_name", mode="before")
    @classmethod
    def _strip_full_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("password")
    @classmethod
    def _password_byte_limit(cls, value: str) -> str:
        return _check_bcrypt_byte_limit(value)


class LoginIn(BaseModel):
    email: EmailStr = Field(max_length=255)
    password: str = Field(max_length=72)

    @field_validator("password")
    @classmethod
    def _password_byte_limit(cls, value: str) -> str:
        return _check_bcrypt_byte_limit(value)


class ProfileUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=255)
    email: EmailStr = Field(max_length=255)
    avatar_url: str | None = None

    @field_validator("full_name", mode="before")
    @classmethod
    def _strip_full_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("avatar_url")
    @classmethod
    def _check_avatar_url(cls, value: str | None) -> str | None:
        return _validate_avatar_url(value)


class PasswordChangeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(min_length=1, max_length=72)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator("current_password", "new_password")
    @classmethod
    def _password_byte_limit(cls, value: str) -> str:
        return _check_bcrypt_byte_limit(value)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: EmailStr
    avatar_url: str | None = None
    is_demo: bool


class TokenEnvelope(BaseModel):
    user: UserOut
    access_token: str
    token_type: Literal["bearer"] = "bearer"


class GoogleLoginIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    credential: str = Field(min_length=10, max_length=8192)
