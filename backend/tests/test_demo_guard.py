"""Unit tests for the demo read-only middleware (no database needed)."""

import uuid

from fastapi.testclient import TestClient

from app.core import security
from app.main import create_app


def make_client() -> TestClient:
    app = create_app()

    @app.get("/api/things")
    async def list_things() -> dict[str, str]:
        return {"status": "list"}

    @app.post("/api/things")
    async def create_thing() -> dict[str, str]:
        return {"status": "created"}

    @app.post("/mutation")
    async def mutate_outside_api() -> dict[str, str]:
        return {"status": "created"}

    return TestClient(app)


def demo_token() -> str:
    return security.create_access_token(
        user_id=uuid.uuid4(), email="demo@spendwise.app", is_demo=True
    )


def real_token() -> str:
    return security.create_access_token(
        user_id=uuid.uuid4(), email="ana@example.com", is_demo=False
    )


def test_demo_mutations_are_blocked() -> None:
    client = make_client()
    headers = {"Authorization": f"Bearer {demo_token()}"}

    for method in ("post", "put", "patch", "delete"):
        response = getattr(client, method)("/api/things", headers=headers)

        assert response.status_code == 403
        assert response.json()["code"] == "DEMO_READ_ONLY"


def test_demo_reads_still_work() -> None:
    client = make_client()
    headers = {"Authorization": f"Bearer {demo_token()}"}

    response = client.get("/api/things", headers=headers)

    assert response.status_code == 200


def test_real_user_mutations_are_unaffected() -> None:
    client = make_client()
    headers = {"Authorization": f"Bearer {real_token()}"}

    response = client.post("/api/things", headers=headers)

    assert response.status_code == 200


def test_anonymous_mutations_reach_the_route() -> None:
    client = make_client()

    response = client.post("/api/things")

    assert response.status_code == 200


def test_options_preflight_is_unaffected() -> None:
    client = make_client()
    headers = {
        "Authorization": f"Bearer {demo_token()}",
        "Origin": "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
    }

    response = client.options("/api/things", headers=headers)

    assert response.status_code != 403
    assert b"DEMO_READ_ONLY" not in response.content


def test_auth_endpoints_are_exempt_from_the_guard() -> None:
    client = make_client()
    headers = {"Authorization": f"Bearer {demo_token()}"}

    # Invalid payload: the guard must pass the request through to the route,
    # which rejects it with the validation error envelope (422), not 403.
    response = client.post("/api/auth/login", headers=headers, json={})

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


def test_non_api_paths_are_unaffected() -> None:
    client = make_client()
    headers = {"Authorization": f"Bearer {demo_token()}"}

    response = client.post("/mutation", headers=headers)

    assert response.status_code == 200


def test_malformed_tokens_pass_through_to_the_routes() -> None:
    client = make_client()
    headers = {"Authorization": "Bearer not.a.token"}

    response = client.post("/api/things", headers=headers)

    assert response.status_code == 200
