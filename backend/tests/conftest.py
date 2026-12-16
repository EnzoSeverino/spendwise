"""Shared integration fixtures for the live-DB test suite (design D10).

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

BACKEND_ROOT = Path(__file__).resolve().parents[1]

# FKs between the five are satisfied by truncating them together.
FRESH_TABLES = "users, accounts, categories, transactions, budgets"


@pytest.fixture(scope="session", autouse=True)
def _apply_migrations() -> None:
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    command.upgrade(config, "head")


@pytest_asyncio.fixture(autouse=True)
async def _fresh_tables() -> AsyncIterator[None]:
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
