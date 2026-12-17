"""Live-DB integration tests for the savings goals API."""

import uuid
from datetime import timedelta

import httpx

from app.services.goals import argentina_today


async def _register(client: httpx.AsyncClient, email: str) -> tuple[str, str]:
    response = await client.post(
        "/api/auth/register",
        json={"full_name": "Goal Tester", "email": email, "password": "password123"},
    )
    assert response.status_code == 201
    body = response.json()
    return body["access_token"], body["user"]["id"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def test_create_list_update_and_delete_goal(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "goals-crud@example.com")
    future_date = (argentina_today() + timedelta(days=95)).isoformat()

    created = await client.post(
        "/api/goals",
        headers=_auth(token),
        json={
            "name": "  Fondo de emergencia  ",
            "target_amount": "100000.00",
            "current_amount": "25000.00",
            "target_date": future_date,
            "icon_key": "shield-check",
            "color": "#006C49",
            "notes": "  Colchón financiero  ",
        },
    )
    assert created.status_code == 201
    goal = created.json()
    assert goal["name"] == "Fondo de emergencia"
    assert goal["notes"] == "Colchón financiero"
    assert goal["remaining_amount"] == "75000.00"
    assert goal["percentage"] == 25.0
    assert goal["status"] == "in_progress"
    assert goal["monthly_suggested"] is not None

    listing = await client.get("/api/goals", headers=_auth(token))
    assert listing.status_code == 200
    assert len(listing.json()) == 1

    updated = await client.put(
        f"/api/goals/{goal['id']}",
        headers=_auth(token),
        json={
            "name": "Reserva total",
            "target_amount": "100000.00",
            "current_amount": "100000.00",
            "target_date": future_date,
            "icon_key": "shield-check",
            "color": "#4648D4",
            "notes": "",
        },
    )
    assert updated.status_code == 200
    updated_body = updated.json()
    assert updated_body["name"] == "Reserva total"
    assert updated_body["notes"] is None
    assert updated_body["status"] == "completed"
    assert updated_body["remaining_amount"] == "0.00"
    assert updated_body["monthly_suggested"] is None

    deleted = await client.delete(f"/api/goals/{goal['id']}", headers=_auth(token))
    assert deleted.status_code == 204
    after = await client.get("/api/goals", headers=_auth(token))
    assert after.json() == []


async def test_goal_contributions_deposit_withdraw_and_overdraft(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "goals-contrib@example.com")
    created = await client.post(
        "/api/goals",
        headers=_auth(token),
        json={"name": "Viaje", "target_amount": "50000.00", "current_amount": "10000.00"},
    )
    goal_id = created.json()["id"]

    deposit = await client.post(
        f"/api/goals/{goal_id}/contributions",
        headers=_auth(token),
        json={"amount": "15000.00", "kind": "deposit", "note": "Aguinaldo"},
    )
    assert deposit.status_code == 201
    assert deposit.json()["goal"]["current_amount"] == "25000.00"
    assert deposit.json()["goal"]["percentage"] == 50.0
    assert deposit.json()["goal"]["contributions_count"] == 1
    assert deposit.json()["contribution"]["note"] == "Aguinaldo"

    withdraw = await client.post(
        f"/api/goals/{goal_id}/contributions",
        headers=_auth(token),
        json={"amount": "5000.00", "kind": "withdraw", "note": "Ajuste"},
    )
    assert withdraw.status_code == 201
    assert withdraw.json()["goal"]["current_amount"] == "20000.00"
    assert withdraw.json()["goal"]["contributions_count"] == 2

    overdraft = await client.post(
        f"/api/goals/{goal_id}/contributions",
        headers=_auth(token),
        json={"amount": "25000.00", "kind": "withdraw"},
    )
    assert overdraft.status_code == 422
    assert overdraft.json()["code"] == "GOAL_INSUFFICIENT_FUNDS"

    history = await client.get(f"/api/goals/{goal_id}/contributions", headers=_auth(token))
    assert history.status_code == 200
    assert len(history.json()) == 2


async def test_goal_validation_and_idor_isolation(client: httpx.AsyncClient) -> None:
    owner_token, _ = await _register(client, "goals-owner@example.com")
    other_token, _ = await _register(client, "goals-other@example.com")

    bad_target = await client.post(
        "/api/goals",
        headers=_auth(owner_token),
        json={"name": "Cero", "target_amount": "0.00"},
    )
    assert bad_target.status_code == 422
    assert bad_target.json()["code"] == "GOAL_TARGET_NOT_POSITIVE"

    bad_current = await client.post(
        "/api/goals",
        headers=_auth(owner_token),
        json={"name": "Negativo", "target_amount": "1000.00", "current_amount": "-10.00"},
    )
    assert bad_current.status_code == 422
    assert bad_current.json()["code"] == "GOAL_AMOUNT_NEGATIVE"

    created = await client.post(
        "/api/goals",
        headers=_auth(owner_token),
        json={"name": "Privada", "target_amount": "10000.00"},
    )
    goal_id = created.json()["id"]

    for method, url in (
        ("PUT", f"/api/goals/{goal_id}"),
        ("DELETE", f"/api/goals/{goal_id}"),
        ("GET", f"/api/goals/{goal_id}/contributions"),
        ("POST", f"/api/goals/{goal_id}/contributions"),
    ):
        payload = (
            {"name": "Hack", "target_amount": "1.00"}
            if method == "PUT"
            else {"amount": "100.00"}
            if method == "POST"
            else None
        )
        res = await client.request(method, url, headers=_auth(other_token), json=payload)
        assert res.status_code == 404
        assert res.json()["code"] == "GOAL_NOT_FOUND"

    missing = await client.delete(f"/api/goals/{uuid.uuid4()}", headers=_auth(owner_token))
    assert missing.status_code == 404
    assert missing.json()["code"] == "GOAL_NOT_FOUND"


async def test_demo_user_has_seeded_goals_and_is_read_only(client: httpx.AsyncClient) -> None:
    demo = await client.post("/api/auth/demo")
    assert demo.status_code == 200
    token = demo.json()["access_token"]

    goals = await client.get("/api/goals", headers=_auth(token))
    assert goals.status_code == 200
    assert len(goals.json()) >= 3

    blocked = await client.post(
        "/api/goals",
        headers=_auth(token),
        json={"name": "Nueva", "target_amount": "5000.00"},
    )
    assert blocked.status_code == 403
    assert blocked.json()["code"] == "DEMO_READ_ONLY"
