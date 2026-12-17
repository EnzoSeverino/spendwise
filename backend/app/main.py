from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

import jwt
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core import security
from app.core.config import settings
from app.core.db import engine
from app.core.errors import demo_read_only, error_envelope, register_error_handlers
from app.routers import (
    accounts,
    auth,
    budgets,
    categories,
    dashboard,
    goals,
    health,
    rates,
    recurring,
    transactions,
)

MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


PUBLIC_AUTH_PATHS = {
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/demo",
    "/api/auth/refresh",
    "/api/auth/logout",
    "/api/auth/google",
}


def _is_api_path(path: str) -> bool:
    return path == "/api" or path.startswith("/api/")


def _is_public_auth_path(path: str) -> bool:
    return path in PUBLIC_AUTH_PATHS


def _bearer_token(request: Request) -> str | None:
    authorization = request.headers.get("Authorization", "")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() == "bearer" and token:
        return token
    return None


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Dispose the async SQLAlchemy engine cleanly on shutdown."""
    yield
    await engine.dispose()


def create_app() -> FastAPI:
    app = FastAPI(title="SpendWise API", lifespan=lifespan)

    # Register demo_read_only_guard BEFORE CORSMiddleware: Starlette wraps
    # middleware LIFO, so CORSMiddleware must be added last to stay outermost
    # and attach CORS headers to 403 DEMO_READ_ONLY responses.
    @app.middleware("http")
    async def demo_read_only_guard(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        """BR-07: demo tokens cannot mutate data outside the auth endpoints.

        GET/HEAD/OPTIONS and non-/api paths pass through untouched; token
        decode failures pass on so `get_current_user` owns the 401.
        """
        if request.method in MUTATING_METHODS and _is_api_path(request.url.path):
            if not _is_public_auth_path(request.url.path):
                token = _bearer_token(request)
                if token is not None:
                    try:
                        claims = security.decode_access_token(token)
                    except jwt.PyJWTError:
                        claims = None
                    if claims is not None and claims.get("is_demo") is True:
                        err = demo_read_only()
                        return JSONResponse(
                            status_code=err.status_code,
                            content=error_envelope(err.code, err.message),
                        )
        return await call_next(request)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_error_handlers(app)

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(accounts.router)
    app.include_router(categories.router)
    app.include_router(transactions.router)
    app.include_router(budgets.router)
    app.include_router(dashboard.router)
    app.include_router(goals.router)
    app.include_router(rates.router)
    app.include_router(recurring.router)
    return app
