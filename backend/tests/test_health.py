import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.routers import health


@pytest.fixture()
def client() -> TestClient:
    return TestClient(create_app())


async def database_ok() -> None:
    return None


async def database_down() -> None:
    raise ConnectionError("database unreachable")


def test_health_is_publicly_accessible(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    """Anonymous GET /health is allowed and never requires credentials."""
    monkeypatch.setattr(health, "check_database", database_ok)

    response = client.get("/health")

    assert response.status_code == 200


def test_health_ok_when_database_reachable(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Database reachable -> 200 {"status": "ok", "database": "ok"}."""
    monkeypatch.setattr(health, "check_database", database_ok)

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_health_error_when_database_unreachable(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Database unreachable -> 503 {"status": "error", "database": "error"}; backend survives."""
    monkeypatch.setattr(health, "check_database", database_down)

    response = client.get("/health")

    assert response.status_code == 503
    assert response.json() == {"status": "error", "database": "error"}

    # The process must survive the failure and keep serving requests.
    monkeypatch.setattr(health, "check_database", database_ok)
    assert client.get("/health").status_code == 200
