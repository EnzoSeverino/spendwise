from collections.abc import AsyncIterator

import httpx
import pytest
import pytest_asyncio

from app.main import create_app
from app.presentation.routers import health


@pytest_asyncio.fixture()
async def client() -> AsyncIterator[httpx.AsyncClient]:
    transport = httpx.ASGITransport(app=create_app())
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as test_client:
        yield test_client


async def database_ok() -> None:
    return None


async def database_down() -> None:
    raise ConnectionError("database unreachable")


async def test_health_is_publicly_accessible(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Anonymous GET /health is allowed and never requires credentials."""
    monkeypatch.setattr(health, "check_database", database_ok)

    response = await client.get("/health")

    assert response.status_code == 200


async def test_health_ok_when_database_reachable(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Database reachable -> 200 {"status": "ok", "database": "ok"}."""
    monkeypatch.setattr(health, "check_database", database_ok)

    response = await client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


async def test_health_error_when_database_unreachable(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Database unreachable -> 503 {"status": "error", "database": "error"}; backend survives."""
    monkeypatch.setattr(health, "check_database", database_down)

    response = await client.get("/health")

    assert response.status_code == 503
    assert response.json() == {"status": "error", "database": "error"}

    # The process must survive the failure and keep serving requests.
    monkeypatch.setattr(health, "check_database", database_ok)
    assert (await client.get("/health")).status_code == 200


async def test_unknown_route_and_wrong_method_use_error_envelope(
    client: httpx.AsyncClient,
) -> None:
    not_found = await client.get("/api/does-not-exist")
    wrong_method = await client.post("/health")

    assert not_found.status_code == 404
    assert not_found.json() == {"code": "NOT_FOUND", "message": "Recurso no encontrado"}
    assert wrong_method.status_code == 405
    assert wrong_method.json() == {
        "code": "METHOD_NOT_ALLOWED",
        "message": "Método no permitido",
    }
