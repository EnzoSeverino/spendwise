"""Unit tests for the demo read-only middleware (no database needed)."""

import uuid

import httpx

from app.core import security
from app.main import create_app


def make_client() -> httpx.AsyncClient:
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

    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


def demo_token() -> str:
    return security.create_access_token(
        user_id=uuid.uuid4(), email="demo@spendwise.app", is_demo=True
    )


def real_token() -> str:
    return security.create_access_token(
        user_id=uuid.uuid4(), email="ana@example.com", is_demo=False
    )


async def test_demo_mutations_are_blocked() -> None:
    headers = {"Authorization": f"Bearer {demo_token()}"}

    async with make_client() as client:
        for method in ("post", "put", "patch", "delete"):
            response = await getattr(client, method)("/api/things", headers=headers)

            assert response.status_code == 403
            assert response.json()["code"] == "DEMO_READ_ONLY"


async def test_demo_reads_still_work() -> None:
    headers = {"Authorization": f"Bearer {demo_token()}"}

    async with make_client() as client:
        response = await client.get("/api/things", headers=headers)

    assert response.status_code == 200


async def test_real_user_mutations_are_unaffected() -> None:
    headers = {"Authorization": f"Bearer {real_token()}"}

    async with make_client() as client:
        response = await client.post("/api/things", headers=headers)

    assert response.status_code == 200


async def test_anonymous_mutations_reach_the_route() -> None:
    async with make_client() as client:
        response = await client.post("/api/things")

    assert response.status_code == 200


async def test_options_preflight_is_unaffected() -> None:
    headers = {
        "Authorization": f"Bearer {demo_token()}",
        "Origin": "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
    }

    async with make_client() as client:
        response = await client.options("/api/things", headers=headers)

    assert response.status_code != 403
    assert b"DEMO_READ_ONLY" not in response.content


async def test_auth_endpoints_are_exempt_from_the_guard() -> None:
    headers = {"Authorization": f"Bearer {demo_token()}"}

    # Invalid payload: the guard must pass the request through to the route,
    # which rejects it with the validation error envelope (422), not 403.
    async with make_client() as client:
        response = await client.post("/api/auth/login", headers=headers, json={})

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


async def test_non_api_paths_are_unaffected() -> None:
    headers = {"Authorization": f"Bearer {demo_token()}"}

    async with make_client() as client:
        response = await client.post("/mutation", headers=headers)

    assert response.status_code == 200


async def test_malformed_tokens_pass_through_to_the_routes() -> None:
    headers = {"Authorization": "Bearer not.a.token"}

    async with make_client() as client:
        response = await client.post("/api/things", headers=headers)

    assert response.status_code == 200


async def test_demo_403_includes_cors_headers_for_allowed_origin() -> None:
    headers = {
        "Authorization": f"Bearer {demo_token()}",
        "Origin": "http://localhost:5173",
    }

    async with make_client() as client:
        response = await client.post("/api/things", headers=headers)

    assert response.status_code == 403
    assert response.json()["code"] == "DEMO_READ_ONLY"
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
