"""Password hashing (bcrypt), JWT access tokens (PyJWT, HS256), and the
reusable `get_current_user` dependency for protected routes.
"""

import asyncio
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.db import get_session
from app.core.errors import unauthorized
from app.models.user import User

ALGORITHM = "HS256"
BCRYPT_ROUNDS = 12

bearer_scheme = HTTPBearer(auto_error=False)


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
    """Decode and verify a token.

    Returns the claims dict on success. Raises jwt.PyJWTError subclasses
    (ExpiredSignatureError, InvalidSignatureError, ...) on any failure; callers
    decide how to react (401 in the auth dependency, "pass through" in the
    demo guard middleware).
    """
    return jwt.decode(
        token,
        settings.secret_key,
        algorithms=[ALGORITHM],
        options={"require": ["exp", "sub"]},
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: AsyncSession = Depends(get_session),
) -> User:
    """Resolve the acting user exclusively from the bearer token (BR-04).

    Every failure mode (missing/malformed/expired token, unknown user)
    raises the same 401 UNAUTHORIZED.
    """
    if credentials is None:
        raise unauthorized()
    try:
        claims = decode_access_token(credentials.credentials)
        user_id = uuid.UUID(claims["sub"])
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        raise unauthorized() from None
    user = await session.get(User, user_id)
    if user is None:
        raise unauthorized()
    return user
