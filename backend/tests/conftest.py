"""Shared integration fixtures for the live-DB test suite (design D10).

Requires the Compose PostgreSQL (`docker compose up -d`); the tests fail fast
with a clear message when it is not reachable.
"""

from collections.abc import AsyncIterator
from pathlib import Path
from urllib.parse import urlparse

import httpx
import pytest
import pytest_asyncio
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from alembic import command
from app.core.config import settings
from app.core.db import engine
from app.main import create_app

BACKEND_ROOT = Path(__file__).resolve().parents[1]

# FKs between the five are satisfied by truncating them together.
FRESH_TABLES = "users, accounts, categories, transactions, budgets"
LOCAL_TEST_HOSTS = {"localhost", "127.0.0.1", "::1"}


def _assert_local_test_database() -> None:
    """Refuse to migrate or TRUNCATE if DATABASE_URL does not point to localhost."""
    parsed = urlparse(settings.database_url)
    if parsed.hostname not in LOCAL_TEST_HOSTS:
        pytest.fail(
            f"Refusing to run destructive test fixtures against non-local host "
            f"{parsed.hostname!r}. Point DATABASE_URL to localhost/127.0.0.1."
        )


@pytest.fixture(scope="session", autouse=True)
def _apply_migrations() -> None:
    _assert_local_test_database()
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    command.upgrade(config, "head")


@pytest_asyncio.fixture(autouse=True)
async def _fresh_tables() -> AsyncIterator[None]:
    _assert_local_test_database()
    await engine.dispose()
    try:
        async with engine.begin() as conn:
            await conn.execute(text(f"TRUNCATE TABLE {FRESH_TABLES}"))
    except SQLAlchemyError as exc:
        pytest.fail(
            "The Compose PostgreSQL is required for the integration tests. "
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
