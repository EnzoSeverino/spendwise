"""Password hashing (bcrypt) and JWT access token primitives (PyJWT, HS256)."""

import asyncio
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt

from app.core.config import settings

ALGORITHM = "HS256"
BCRYPT_ROUNDS = 12


def hash_password(password: str) -> str:
    return bcrypt.hashpw(
        password.encode("utf-8"), bcrypt.gensalt(rounds=BCRYPT_ROUNDS)
    ).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


# Computed once at startup so login can spend comparable bcrypt time when a user
# does not exist or is the demo account (mitigates email-enumeration timing).
DUMMY_PASSWORD_HASH = hash_password("spendwise-dummy-timing-guard")


async def hash_password_async(password: str) -> str:
    """Offload CPU-bound bcrypt hashing off the asyncio event loop."""
    return await asyncio.to_thread(hash_password, password)


async def verify_password_async(password: str, password_hash: str) -> bool:
    """Offload CPU-bound bcrypt verification off the asyncio event loop."""
    return await asyncio.to_thread(verify_password, password, password_hash)


def create_access_token(*, user_id: uuid.UUID | str, email: str, is_demo: bool) -> str:
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "email": email,
        "is_demo": is_demo,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
        "iat": now,
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and verify a token. Raises jwt.PyJWTError subclasses on failure."""
    return jwt.decode(
        token,
        settings.secret_key,
        algorithms=[ALGORITHM],
        options={"require": ["exp", "sub"]},
    )
