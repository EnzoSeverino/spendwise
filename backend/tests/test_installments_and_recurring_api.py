"""Live-DB integration tests for installment purchases and recurring rules."""

import uuid
from datetime import timedelta

import httpx

from app.services.goals import argentina_today


async def _register(client: httpx.AsyncClient, email: str) -> tuple[str, str]:
    response = await client.post(
        "/api/auth/register",
        json={"full_name": "Recurring Tester", "email": email, "password": "password123"},
    )
    assert response.status_code == 201
    body = response.json()
    return body["access_token"], body["user"]["id"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def _setup_account_and_category(
    client: httpx.AsyncClient, token: str
) -> tuple[str, str, str]:
    acc_res = await client.get("/api/accounts", headers=_auth(token))
    cat_res = await client.get("/api/categories", headers=_auth(token))
    account_id = acc_res.json()[0]["id"]
    expense_cat = next(c["id"] for c in cat_res.json() if c["type"] == "expense")
    income_cat = next(c["id"] for c in cat_res.json() if c["type"] == "income")
    return account_id, expense_cat, income_cat


async def test_installments_split_total_months_and_delete_scope(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "installments@example.com")
    account_id, expense_cat, income_cat = await _setup_account_and_category(client, token)

    bad_income = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "income",
            "amount": "100.00",
            "transaction_date": "2026-01-31",
            "account_id": account_id,
            "category_id": income_cat,
            "installments": 3,
        },
    )
    assert bad_income.status_code == 422
    assert bad_income.json()["code"] == "INSTALLMENTS_EXPENSE_ONLY"

    created = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "expense",
            "amount": "100.00",
            "transaction_date": "2026-01-31",
            "account_id": account_id,
            "category_id": expense_cat,
            "description": "Auriculares",
            "installments": 3,
            "amount_is_total": True,
        },
    )
    assert created.status_code == 201
    first = created.json()
    assert first["installment_number"] == 1
    assert first["installment_total"] == 3
    assert first["amount"] == "33.34"
    group_id = first["installment_group_id"]
    assert group_id is not None

    listing = await client.get("/api/transactions", headers=_auth(token))
    items = [tx for tx in listing.json()["items"] if tx["installment_group_id"] == group_id]
    assert len(items) == 3
    by_num = {tx["installment_number"]: tx for tx in items}
    assert by_num[1]["transaction_date"] == "2026-01-31"
    assert by_num[2]["transaction_date"] == "2026-02-28"
    assert by_num[3]["transaction_date"] == "2026-03-31"
    assert by_num[2]["amount"] == "33.33"
    assert by_num[3]["amount"] == "33.33"

    del_single = await client.delete(
        f"/api/transactions/{by_num[3]['id']}?scope=single",
        headers=_auth(token),
    )
    assert del_single.status_code == 204
    after_single = await client.get("/api/transactions", headers=_auth(token))
    assert len(after_single.json()["items"]) == 2

    del_group = await client.delete(
        f"/api/transactions/{by_num[1]['id']}?scope=group",
        headers=_auth(token),
    )
    assert del_group.status_code == 204
    after_group = await client.get("/api/transactions", headers=_auth(token))
    assert after_group.json()["items"] == []


async def test_recurring_rules_crud_materialize_run_and_idor(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "recurring@example.com")
    other_token, _ = await _register(client, "recurring-other@example.com")
    account_id, expense_cat, _ = await _setup_account_and_category(client, token)

    today = argentina_today()
    two_weeks_ago = (today - timedelta(days=14)).isoformat()

    created = await client.post(
        "/api/recurring",
        headers=_auth(token),
        json={
            "type": "expense",
            "amount": "12000.00",
            "description": "  Gimnasio  ",
            "account_id": account_id,
            "category_id": expense_cat,
            "frequency": "weekly",
            "next_run_date": two_weeks_ago,
        },
    )
    assert created.status_code == 201
    rule = created.json()
    assert rule["description"] == "Gimnasio"
    assert rule["due_count"] == 3
    assert rule["monthly_equivalent"] == "52000.00"

    foreign = await client.patch(
        f"/api/recurring/{rule['id']}/toggle",
        headers=_auth(other_token),
    )
    assert foreign.status_code == 404
    assert foreign.json()["code"] == "RECURRING_NOT_FOUND"

    mat_first = await client.post("/api/recurring/materialize", headers=_auth(token))
    assert mat_first.status_code == 200
    assert mat_first.json()["generated"] == 3
    assert mat_first.json()["rules_processed"] == 1

    mat_second = await client.post("/api/recurring/materialize", headers=_auth(token))
    assert mat_second.status_code == 200
    assert mat_second.json()["generated"] == 0

    manual = await client.post(f"/api/recurring/{rule['id']}/run", headers=_auth(token))
    assert manual.status_code == 201
    assert manual.json()["transaction"]["recurring_rule_id"] == rule["id"]

    toggled = await client.patch(
        f"/api/recurring/{rule['id']}/toggle", headers=_auth(token)
    )
    assert toggled.status_code == 200
    assert toggled.json()["is_active"] is False

    blocked_run = await client.post(f"/api/recurring/{rule['id']}/run", headers=_auth(token))
    assert blocked_run.status_code == 422
    assert blocked_run.json()["code"] == "RECURRING_INACTIVE"

    deleted = await client.delete(f"/api/recurring/{rule['id']}", headers=_auth(token))
    assert deleted.status_code == 204
    assert uuid.UUID(rule["id"])


async def test_demo_user_has_seeded_recurring_and_is_read_only(
    client: httpx.AsyncClient,
) -> None:
    demo = await client.post("/api/auth/demo")
    assert demo.status_code == 200
    token = demo.json()["access_token"]

    rules = await client.get("/api/recurring", headers=_auth(token))
    assert rules.status_code == 200
    assert len(rules.json()) >= 3

    blocked = await client.post("/api/recurring/materialize", headers=_auth(token))
    assert blocked.status_code == 403
    assert blocked.json()["code"] == "DEMO_READ_ONLY"


async def test_account_with_recurring_rule_archives_and_blocks_currency_change(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "recurring-history@example.com")
    _, expense_cat, _ = await _setup_account_and_category(client, token)

    acc_res = await client.post(
        "/api/accounts",
        headers=_auth(token),
        json={
            "name": "Solo Recurrente",
            "type": "bank",
            "icon_key": "galicia",
            "initial_balance": "0.00",
            "currency": "ARS",
        },
    )
    assert acc_res.status_code == 201
    acc = acc_res.json()

    rule_res = await client.post(
        "/api/recurring",
        headers=_auth(token),
        json={
            "type": "expense",
            "amount": "5000.00",
            "description": "Seguro",
            "account_id": acc["id"],
            "category_id": expense_cat,
            "frequency": "monthly",
            "next_run_date": (argentina_today() + timedelta(days=5)).isoformat(),
        },
    )
    assert rule_res.status_code == 201

    # Currency change is blocked because a RecurringRule references this account.
    currency_change = await client.put(
        f"/api/accounts/{acc['id']}",
        headers=_auth(token),
        json={
            "name": "Solo Recurrente",
            "type": "bank",
            "icon_key": "galicia",
            "initial_balance": "0.00",
            "currency": "USD",
        },
    )
    assert currency_change.status_code == 422
    assert currency_change.json()["code"] == "ACCOUNT_CURRENCY_IMMUTABLE"

    # Deleting archives (200) cleanly instead of crashing with FK IntegrityError (500).
    delete_res = await client.delete(f"/api/accounts/{acc['id']}", headers=_auth(token))
    assert delete_res.status_code == 200
    assert delete_res.json()["is_active"] is False
