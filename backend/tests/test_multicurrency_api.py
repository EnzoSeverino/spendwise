"""Live-DB integration tests for ARS/USD multicurrency isolation."""

import httpx

from app.services.goals import argentina_today


async def _register(client: httpx.AsyncClient, email: str) -> str:
    response = await client.post(
        "/api/auth/register",
        json={"full_name": "Multi Currency", "email": email, "password": "password123"},
    )
    assert response.status_code == 201
    return response.json()["access_token"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def test_usd_account_currency_mutability_and_transfer_isolation(
    client: httpx.AsyncClient,
) -> None:
    token = await _register(client, "multi-acc@example.com")
    accounts_res = await client.get("/api/accounts", headers=_auth(token))
    ars_acc = accounts_res.json()[0]
    assert ars_acc["currency"] == "ARS"

    usd_acc_1 = await client.post(
        "/api/accounts",
        headers=_auth(token),
        json={
            "name": "Caja USD",
            "type": "cash",
            "icon_key": "cash",
            "initial_balance": "100.00",
            "currency": "USD",
        },
    )
    assert usd_acc_1.status_code == 201
    usd_1 = usd_acc_1.json()
    assert usd_1["currency"] == "USD"

    usd_acc_2 = await client.post(
        "/api/accounts",
        headers=_auth(token),
        json={
            "name": "Banco USD",
            "type": "bank",
            "icon_key": "galicia",
            "initial_balance": "500.00",
            "currency": "USD",
        },
    )
    assert usd_acc_2.status_code == 201
    usd_2 = usd_acc_2.json()

    # Account with no movements can switch currency.
    switched = await client.put(
        f"/api/accounts/{usd_2['id']}",
        headers=_auth(token),
        json={
            "name": "Banco USD",
            "type": "bank",
            "icon_key": "galicia",
            "initial_balance": "500.00",
            "currency": "ARS",
        },
    )
    assert switched.status_code == 200
    assert switched.json()["currency"] == "ARS"

    # Switch back to USD before recording movements.
    reverted = await client.put(
        f"/api/accounts/{usd_2['id']}",
        headers=_auth(token),
        json={
            "name": "Banco USD",
            "type": "bank",
            "icon_key": "galicia",
            "initial_balance": "500.00",
            "currency": "USD",
        },
    )
    assert reverted.status_code == 200

    today = argentina_today().isoformat()
    mismatch = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "50.00",
            "transaction_date": today,
            "account_id": ars_acc["id"],
            "destination_account_id": usd_1["id"],
        },
    )
    assert mismatch.status_code == 422
    assert mismatch.json()["code"] == "TRANSFER_CURRENCY_MISMATCH"

    same_currency_transfer = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "50.00",
            "transaction_date": today,
            "account_id": usd_2["id"],
            "destination_account_id": usd_1["id"],
        },
    )
    assert same_currency_transfer.status_code == 201
    assert same_currency_transfer.json()["currency"] == "USD"

    blocked_change = await client.put(
        f"/api/accounts/{usd_1['id']}",
        headers=_auth(token),
        json={
            "name": "Caja USD",
            "type": "cash",
            "icon_key": "cash",
            "initial_balance": "100.00",
            "currency": "ARS",
        },
    )
    assert blocked_change.status_code == 422
    assert blocked_change.json()["code"] == "ACCOUNT_CURRENCY_IMMUTABLE"


async def test_dashboard_budgets_goals_and_recurring_isolate_ars_and_usd(
    client: httpx.AsyncClient,
) -> None:
    token = await _register(client, "multi-dash@example.com")
    accounts = (await client.get("/api/accounts", headers=_auth(token))).json()
    ars_acc_id = accounts[0]["id"]

    usd_acc = (
        await client.post(
            "/api/accounts",
            headers=_auth(token),
            json={
                "name": "Ahorro USD",
                "type": "bank",
                "icon_key": "brubank",
                "initial_balance": "1000.00",
                "currency": "USD",
            },
        )
    ).json()

    cats = (await client.get("/api/categories", headers=_auth(token))).json()
    expense_cat = next(c["id"] for c in cats if c["type"] == "expense")
    income_cat = next(c["id"] for c in cats if c["type"] == "income")

    today = argentina_today()
    today_iso = today.isoformat()
    month = f"{today.year:04d}-{today.month:02d}"

    await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "expense",
            "amount": "2000.00",
            "transaction_date": today_iso,
            "account_id": ars_acc_id,
            "category_id": expense_cat,
            "description": "Compra ARS",
        },
    )
    await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "expense",
            "amount": "200.00",
            "transaction_date": today_iso,
            "account_id": usd_acc["id"],
            "category_id": expense_cat,
            "description": "Compra USD",
        },
    )
    await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "income",
            "amount": "500.00",
            "transaction_date": today_iso,
            "account_id": usd_acc["id"],
            "category_id": income_cat,
            "description": "Freelance USD",
        },
    )

    usd_only = await client.get("/api/transactions?currency=USD", headers=_auth(token))
    assert usd_only.status_code == 200
    assert usd_only.json()["total"] == 2
    assert all(tx["currency"] == "USD" for tx in usd_only.json()["items"])

    ars_kpis = (
        await client.get(f"/api/dashboard/kpis?month={month}&currency=ARS", headers=_auth(token))
    ).json()
    usd_kpis = (
        await client.get(f"/api/dashboard/kpis?month={month}&currency=USD", headers=_auth(token))
    ).json()
    assert ars_kpis["expense"] == "2000.00"
    assert ars_kpis["income"] == "0.00"
    assert ars_kpis["active_accounts"] == 1
    assert usd_kpis["expense"] == "200.00"
    assert usd_kpis["income"] == "500.00"
    assert usd_kpis["balance_total"] == "1300.00"
    assert usd_kpis["active_accounts"] == 1

    # ARS budget ignores the 200.00 USD expense on the same category.
    budget = (
        await client.post(
            "/api/budgets",
            headers=_auth(token),
            json={
                "category_id": expense_cat,
                "month": month,
                "limit_amount": "10000.00",
                "currency": "ARS",
            },
        )
    ).json()
    assert budget["spent_amount"] == "2000.00"

    usd_goal = await client.post(
        "/api/goals",
        headers=_auth(token),
        json={"name": "Viaje USD", "target_amount": "2000.00", "currency": "USD"},
    )
    assert usd_goal.status_code == 201
    assert usd_goal.json()["currency"] == "USD"

    rule = await client.post(
        "/api/recurring",
        headers=_auth(token),
        json={
            "type": "expense",
            "amount": "20.00",
            "description": "Cloud USD",
            "account_id": usd_acc["id"],
            "category_id": expense_cat,
            "frequency": "monthly",
            "next_run_date": today_iso,
        },
    )
    assert rule.status_code == 201
    assert rule.json()["currency"] == "USD"
    run_res = await client.post(f"/api/recurring/{rule.json()['id']}/run", headers=_auth(token))
    assert run_res.status_code == 201
    assert run_res.json()["transaction"]["currency"] == "USD"
