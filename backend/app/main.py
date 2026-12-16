from collections.abc import Awaitable, Callable

import jwt
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core import security
from app.core.config import settings
from app.core.errors import error_envelope, register_error_handlers
from app.routers import accounts, auth, budgets, categories, dashboard, health, transactions

MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def _is_api_path(path: str) -> bool:
    return path == "/api" or path.startswith("/api/")


def _is_auth_path(path: str) -> bool:
    return path == "/api/auth" or path.startswith("/api/auth/")


def _bearer_token(request: Request) -> str | None:
    authorization = request.headers.get("Authorization", "")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() == "bearer" and token:
        return token
    return None


def create_app() -> FastAPI:
    app = FastAPI(title="SpendWise API")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def demo_read_only_guard(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        """BR-07: demo tokens cannot mutate data outside the auth endpoints.

        GET/HEAD/OPTIONS and non-/api paths pass through untouched; token
        decode failures pass on so `get_current_user` owns the 401.
        """
        if request.method in MUTATING_METHODS and _is_api_path(request.url.path):
            if not _is_auth_path(request.url.path):
                token = _bearer_token(request)
                if token is not None:
                    try:
                        claims = security.decode_access_token(token)
                    except jwt.PyJWTError:
                        claims = None
                    if claims is not None and claims.get("is_demo") is True:
                        return JSONResponse(
                            status_code=403,
                            content=error_envelope(
                                "DEMO_READ_ONLY", "La cuenta demo es de solo lectura"
                            ),
                        )
        return await call_next(request)

    register_error_handlers(app)

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(accounts.router)
    app.include_router(categories.router)
    app.include_router(transactions.router)
    app.include_router(budgets.router)
    app.include_router(dashboard.router)
    return app
