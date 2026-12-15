"""Live-DB integration tests for the auth API.

Requires the Compose PostgreSQL (`docker compose up -d`); the tests fail fast
with a clear message when it is not reachable.
"""

from collections.abc import AsyncIterator
from pathlib import Path

import httpx
import pytest
import pytest_asyncio
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from alembic import command
from app.core.db import engine
from app.main import create_app
from app.services.demo_seed import DEMO_EMAIL, DEMO_FULL_NAME

BACKEND_ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session", autouse=True)
def _apply_migrations() -> None:
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    command.upgrade(config, "head")


@pytest_asyncio.fixture(autouse=True)
async def _fresh_users_table() -> AsyncIterator[None]:
    await engine.dispose()
    try:
        async with engine.begin() as conn:
            await conn.execute(text("TRUNCATE TABLE users"))
    except SQLAlchemyError as exc:
        pytest.fail(
            "The Compose PostgreSQL is required for the auth integration tests. "
            "Start it with `docker compose up -d` and re-run.\n"
            f"Underlying error: {exc}"
        )
    yield
    await engine.dispose()


@pytest_asyncio.fixture()
async def client() -> AsyncIterator[httpx.AsyncClient]:
    transport = httpx.ASGITransport(app=create_app())
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as test_client:
        yield test_client


async def register_user(
    client: httpx.AsyncClient,
    email: str = "ana@example.com",
    password: str = "password123",
    full_name: str = "Ana Diaz",
) -> httpx.Response:
    return await client.post(
        "/api/auth/register",
        json={"full_name": full_name, "email": email, "password": password},
    )


# --- register ---------------------------------------------------------------


async def test_register_returns_201_profile_and_token(client: httpx.AsyncClient) -> None:
    response = await register_user(client)

    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and body["access_token"]
    assert body["user"]["full_name"] == "Ana Diaz"
    assert body["user"]["email"] == "ana@example.com"
    assert body["user"]["is_demo"] is False
    assert body["user"]["id"]


async def test_register_lowercases_email(client: httpx.AsyncClient) -> None:
    response = await register_user(client, email="Ana.Diaz@Example.COM")

    assert response.status_code == 201
    assert response.json()["user"]["email"] == "ana.diaz@example.com"


async def test_register_duplicate_email_returns_409(client: httpx.AsyncClient) -> None:
    first = await register_user(client)
    assert first.status_code == 201

    # Same email, different casing: still a duplicate.
    duplicate = await register_user(client, email="ANA@example.com")

    assert duplicate.status_code == 409
    assert duplicate.json() == {
        "code": "EMAIL_ALREADY_REGISTERED",
        "message": "Ese email ya está registrado",
    }


async def test_register_malformed_email_returns_422(client: httpx.AsyncClient) -> None:
    response = await register_user(client, email="not-an-email")

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


async def test_register_short_password_returns_422(client: httpx.AsyncClient) -> None:
    response = await register_user(client, email="short@example.com", password="1234567")

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


# --- login ------------------------------------------------------------------


async def test_login_returns_200_profile_and_token(client: httpx.AsyncClient) -> None:
    registered = await register_user(client)
    assert registered.status_code == 201

    response = await client.post(
        "/api/auth/login",
        json={"email": "ana@example.com", "password": "password123"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["id"] == registered.json()["user"]["id"]


async def test_login_wrong_password_and_unknown_email_share_the_same_error(
    client: httpx.AsyncClient,
) -> None:
    registered = await register_user(client)
    assert registered.status_code == 201

    wrong_password = await client.post(
        "/api/auth/login",
        json={"email": "ana@example.com", "password": "wrong-password"},
    )
    unknown_email = await client.post(
        "/api/auth/login",
        json={"email": "ghost@example.com", "password": "password123"},
    )

    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401
    # Identical shape: never reveals whether the email exists (US-04).
    assert wrong_password.json() == unknown_email.json()
    assert wrong_password.json() == {
        "code": "INVALID_CREDENTIALS",
        "message": "Email o contraseña incorrectos",
    }


# --- demo -------------------------------------------------------------------


async def test_demo_creates_the_account_once_and_is_idempotent(
    client: httpx.AsyncClient,
) -> None:
    first = await client.post("/api/auth/demo")
    second = await client.post("/api/auth/demo")

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["user"]["is_demo"] is True
    assert second.json()["user"]["id"] == first.json()["user"]["id"]

    async with engine.connect() as conn:
        count = (
            await conn.execute(text("SELECT count(*) FROM users WHERE is_demo = true"))
        ).scalar_one()
    assert count == 1


async def test_demo_account_never_authenticates_via_login(client: httpx.AsyncClient) -> None:
    created = await client.post("/api/auth/demo")
    assert created.status_code == 200

    for password in ("password123", "Cuenta Demo", ""):
        response = await client.post(
            "/api/auth/login",
            json={"email": DEMO_EMAIL, "password": password},
        )
        assert response.status_code == 401
        assert response.json()["code"] == "INVALID_CREDENTIALS"


async def test_demo_profile_uses_the_demo_identity(client: httpx.AsyncClient) -> None:
    response = await client.post("/api/auth/demo")

    user = response.json()["user"]
    assert user["email"] == DEMO_EMAIL
    assert user["full_name"] == DEMO_FULL_NAME
    assert user["is_demo"] is True


# --- me ---------------------------------------------------------------------


async def test_me_returns_the_authenticated_profile(client: httpx.AsyncClient) -> None:
    token = (await client.post("/api/auth/demo")).json()["access_token"]

    response = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    body = response.json()
    assert body["email"] == DEMO_EMAIL
    assert body["is_demo"] is True


async def test_me_is_401_anonymous_and_for_garbage_tokens(client: httpx.AsyncClient) -> None:
    anonymous = await client.get("/api/auth/me")
    garbage = await client.get("/api/auth/me", headers={"Authorization": "Bearer not.a.token"})

    assert anonymous.status_code == 401
    assert garbage.status_code == 401
    assert anonymous.json() == garbage.json() == {
        "code": "UNAUTHORIZED",
        "message": "No autorizado",
    }
