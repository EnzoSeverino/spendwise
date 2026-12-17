from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _check_bcrypt_byte_limit(value: str) -> str:
    if len(value.encode("utf-8")) > 72:
        raise ValueError("La contraseña no puede superar los 72 bytes")
    return value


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


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: EmailStr
    is_demo: bool


class TokenEnvelope(BaseModel):
    user: UserOut
    access_token: str
    token_type: Literal["bearer"] = "bearer"
