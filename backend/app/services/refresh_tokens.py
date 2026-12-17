import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import Request, Response
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import unauthorized
from app.models.refresh_token import RefreshToken
from app.models.user import User

REFRESH_COOKIE_NAME = "spendwise_refresh"
REFRESH_COOKIE_PATH = "/api/auth"


def verify_cookie_csrf(request: Request) -> None:
    """Enforce trusted Origin and custom fetch header on cookie-authenticated endpoints."""
    origin = request.headers.get("Origin")
    if origin is not None and origin not in settings.cors_origins_list:
        raise unauthorized()
    if settings.cookie_secure and request.headers.get("X-Requested-With") != "fetch":
        raise unauthorized()


def hash_refresh_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def set_refresh_cookie(response: Response, raw_token: str) -> None:
    samesite = "none" if settings.cookie_secure else "lax"
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=samesite,
        path=REFRESH_COOKIE_PATH,
        max_age=settings.refresh_token_expire_days * 86400,
    )


def clear_refresh_cookie(response: Response) -> None:
    samesite = "none" if settings.cookie_secure else "lax"
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=REFRESH_COOKIE_PATH,
        secure=settings.cookie_secure,
        httponly=True,
        samesite=samesite,
    )


async def issue_refresh_token(session: AsyncSession, user_id: uuid.UUID) -> str:
    raw = secrets.token_urlsafe(48)
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
    row = RefreshToken(
        user_id=user_id,
        token_hash=hash_refresh_token(raw),
        expires_at=expires_at,
    )
    session.add(row)
    await session.flush()
    return raw


async def revoke_all_user_tokens(session: AsyncSession, user_id: uuid.UUID) -> None:
    now = datetime.now(timezone.utc)
    await session.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )


async def revoke_single_token(session: AsyncSession, raw_token: str | None) -> None:
    if not raw_token:
        return
    token_hash = hash_refresh_token(raw_token)
    now = datetime.now(timezone.utc)
    await session.execute(
        update(RefreshToken)
        .where(RefreshToken.token_hash == token_hash, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    await session.commit()


async def rotate_refresh_token(
    session: AsyncSession, raw_token: str | None
) -> tuple[User, str]:
    if not raw_token:
        raise unauthorized()

    token_hash = hash_refresh_token(raw_token)
    row = await session.scalar(
        select(RefreshToken)
        .where(RefreshToken.token_hash == token_hash)
        .with_for_update()
    )
    if row is None:
        raise unauthorized()

    now = datetime.now(timezone.utc)
    if row.revoked_at is not None:
        # Reuse detected: invalidate all active sessions for this user.
        await revoke_all_user_tokens(session, row.user_id)
        await session.commit()
        raise unauthorized()

    if row.expires_at <= now:
        row.revoked_at = now
        await session.commit()
        raise unauthorized()

    user = await session.get(User, row.user_id)
    if user is None or user.is_demo:
        row.revoked_at = now
        await session.commit()
        raise unauthorized()

    row.revoked_at = now
    new_raw = await issue_refresh_token(session, user.id)
    await session.commit()
    return user, new_raw
