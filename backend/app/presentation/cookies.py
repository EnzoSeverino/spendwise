"""HTTP cookie and CSRF helpers for refresh-token endpoints."""

from fastapi import Request, Response

from app.core.config import settings
from app.domain.errors import unauthorized

REFRESH_COOKIE_NAME = "spendwise_refresh"
REFRESH_COOKIE_PATH = "/api/auth"


def verify_cookie_csrf(request: Request) -> None:
    """Enforce trusted Origin and custom fetch header on cookie-authenticated endpoints."""
    origin = request.headers.get("Origin")
    if origin is not None and origin not in settings.cors_origins_list:
        raise unauthorized()
    if settings.cookie_secure and request.headers.get("X-Requested-With") != "fetch":
        raise unauthorized()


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
