"""Live-DB integration tests for the budgets API (spec: budgets).

Requires the Compose PostgreSQL (`docker compose up -d`); shared fixtures live
in ``tests/conftest.py``. Movements and budgets are seeded through direct SQL
where the API is not the subject under test (progress and listing seams).
"""

import uuid
from datetime import date
from decimal import Decimal

import httpx
from sqlalchemy import text

from app.infrastructure.db.session import engine


async def _register(client: httpx.AsyncClient, email: str) -> tuple[str, str]:
    response = await client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "password123"},
    )
    assert response.status_code == 201
    body = response.json()
    return body["access_token"], body["user"]["id"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def _category_id(client: httpx.AsyncClient, token: str, name: str) -> str:
    response = await client.get("/api/categories", headers=_auth(token))
    assert response.status_code == 200
    for category in response.json():
        if category["name"] == name:
            return category["id"]
    raise AssertionError(f"seeded category {name!r} not found")


async def _create_account(
    client: httpx.AsyncClient,
    token: str,
    name: str = "Billetera",
) -> str:
    response = await client.post(
        "/api/accounts",
        headers=_auth(token),
        json={
            "name": name,
            "type": "wallet",
            "icon_key": "generic_wallet",
            "initial_balance": "0.00",
        },
    )
    assert response.status_code == 201
    return response.json()["id"]


async def _create_budget(
    client: httpx.AsyncClient,
    token: str,
    *,
    category_id: str,
    month: str,
    limit_amount: str,
) -> httpx.Response:
    return await client.post(
        "/api/budgets",
        headers=_auth(token),
        json={"category_id": category_id, "month": month, "limit_amount": limit_amount},
    )


async def _list_budgets(
    client: httpx.AsyncClient, token: str, month: str
) -> list[dict]:
    response = await client.get("/api/budgets", params={"month": month}, headers=_auth(token))
    assert response.status_code == 200
    return response.json()


async def _insert_budget(
    client: httpx.AsyncClient,
    token: str,
    *,
    category_id: str,
    month: str,
    limit_amount: str,
) -> str:
    """Insert a budget through direct SQL (change-03 ``engine.begin()`` pattern)."""
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    year, month_number = (int(part) for part in month.split("-"))
    async with engine.begin() as conn:
        result = await conn.execute(
            text(
                "INSERT INTO budgets (user_id, category_id, year, month, limit_amount) "
                "VALUES (:u, :c, :y, :m, :limit) "
                "RETURNING id"
            ),
            {
                "u": uuid.UUID(owner_id),
                "c": uuid.UUID(category_id),
                "y": year,
                "m": month_number,
                "limit": Decimal(limit_amount),
            },
        )
        return str(result.scalar_one())


async def _insert_movement(
    client: httpx.AsyncClient,
    token: str,
    *,
    account_id: str,
    category_id: str,
    amount: str,
    transaction_date: str,
) -> str:
    """Insert an expense movement through direct SQL (change-03 pattern)."""
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    async with engine.begin() as conn:
        result = await conn.execute(
            text(
                "INSERT INTO transactions "
                "(user_id, account_id, category_id, type, amount, transaction_date) "
                "VALUES (:u, :a, :c, 'expense', :am, :d) "
                "RETURNING id"
            ),
            {
                "u": uuid.UUID(owner_id),
                "a": uuid.UUID(account_id),
                "c": uuid.UUID(category_id),
                "am": Decimal(amount),
                "d": date.fromisoformat(transaction_date),
            },
        )
        return str(result.scalar_one())


async def _set_category_inactive(client: httpx.AsyncClient, token: str, category_id: str) -> None:
    """Produce the archived state via direct SQL (the categories seam under test)."""
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    async with engine.begin() as conn:
        await conn.execute(
            text("UPDATE categories SET is_active = false WHERE id = :id AND user_id = :u"),
            {"id": uuid.UUID(category_id), "u": uuid.UUID(owner_id)},
        )


# --- ownership (BR-04/05) ---------------------------------------------------


async def test_ownership_is_rejected_without_a_token(client: httpx.AsyncClient) -> None:
    budget_id = str(uuid.uuid4())
    payload = {
        "category_id": budget_id,
        "month": "2026-12",
        "limit_amount": "100.00",
    }

    listing = await client.get("/api/budgets", params={"month": "2026-12"})
    created = await client.post("/api/budgets", json=payload)
    updated = await client.put(f"/api/budgets/{budget_id}", json=payload)
    deleted = await client.delete(f"/api/budgets/{budget_id}")

    for response in (listing, created, updated, deleted):
        assert response.status_code == 401
        assert response.json() == {"code": "UNAUTHORIZED", "message": "No autorizado"}


async def test_ownership_hides_foreign_budgets_behind_404(client: httpx.AsyncClient) -> None:
    token_a, _ = await _register(client, "ana@example.com")
    token_b, _ = await _register(client, "beto@example.com")
    category_b = await _category_id(client, token_b, "Alimentación")
    response = await _create_budget(
        client, token_b, category_id=category_b, month="2026-12", limit_amount="100.00"
    )
    assert response.status_code == 201
    budget_id = response.json()["id"]

    updated = await client.put(
        f"/api/budgets/{budget_id}",
        headers=_auth(token_a),
        json={"category_id": category_b, "month": "2026-12", "limit_amount": "999.00"},
    )
    deleted = await client.delete(f"/api/budgets/{budget_id}", headers=_auth(token_a))

    for response in (updated, deleted):
        # BR-05: unknown and foreign ids share the same 404, no leak.
        assert response.status_code == 404
        assert response.json() == {
            "code": "BUDGET_NOT_FOUND",
            "message": "El presupuesto no existe",
        }

    # The budget is unchanged and still listed for its owner.
    rows = await _list_budgets(client, token_b, "2026-12")
    assert [row["id"] for row in rows] == [budget_id]
    assert rows[0]["limit_amount"] == "100.00"


async def test_ownership_listing_returns_only_own_budgets(client: httpx.AsyncClient) -> None:
    token_a, _ = await _register(client, "ana@example.com")
    token_b, _ = await _register(client, "beto@example.com")
    category_a = await _category_id(client, token_a, "Alimentación")
    category_b = await _category_id(client, token_b, "Alimentación")
    response_a = await _create_budget(
        client, token_a, category_id=category_a, month="2026-12", limit_amount="100.00"
    )
    response_b = await _create_budget(
        client, token_b, category_id=category_b, month="2026-12", limit_amount="200.00"
    )
    assert response_a.status_code == 201
    assert response_b.status_code == 201

    rows_a = await _list_budgets(client, token_a, "2026-12")
    rows_b = await _list_budgets(client, token_b, "2026-12")

    assert [row["id"] for row in rows_a] == [response_a.json()["id"]]
    assert [row["id"] for row in rows_b] == [response_b.json()["id"]]


# --- creation (BR-19/20) ----------------------------------------------------


async def test_creation_rejects_income_category(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    income_id = await _category_id(client, token, "Sueldo")

    response = await _create_budget(
        client, token, category_id=income_id, month="2026-12", limit_amount="100.00"
    )

    # BR-19: budgets only apply to expense categories.
    assert response.status_code == 422
    assert response.json() == {
        "code": "BUDGET_CATEGORY_NOT_EXPENSE",
        "message": "Solo se pueden presupuestar categorías de gasto",
    }
    assert await _list_budgets(client, token, "2026-12") == []


async def test_creation_rejects_inactive_category(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    expense_id = await _category_id(client, token, "Alimentación")
    await _set_category_inactive(client, token, expense_id)

    response = await _create_budget(
        client, token, category_id=expense_id, month="2026-12", limit_amount="100.00"
    )

    assert response.status_code == 422
    assert response.json() == {
        "code": "BUDGET_CATEGORY_INACTIVE",
        "message": "La categoría está archivada y no admite presupuestos",
    }
    assert await _list_budgets(client, token, "2026-12") == []


async def test_creation_rejects_unknown_and_foreign_categories(
    client: httpx.AsyncClient,
) -> None:
    token_a, _ = await _register(client, "ana@example.com")
    token_b, _ = await _register(client, "beto@example.com")
    foreign_id = await _category_id(client, token_b, "Alimentación")

    unknown = await _create_budget(
        client,
        token_a,
        category_id=str(uuid.uuid4()),
        month="2026-12",
        limit_amount="100.00",
    )
    foreign = await _create_budget(
        client, token_a, category_id=foreign_id, month="2026-12", limit_amount="100.00"
    )

    for response in (unknown, foreign):
        # BR-05: unknown and foreign ids share the same 404, no leak.
        assert response.status_code == 404
        assert response.json() == {
            "code": "CATEGORY_NOT_FOUND",
            "message": "La categoría no existe",
        }
    assert await _list_budgets(client, token_a, "2026-12") == []


async def test_creation_rejects_non_positive_limit(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    expense_id = await _category_id(client, token, "Alimentación")

    for limit_amount in ("0.00", "-5.00"):
        response = await _create_budget(
            client, token, category_id=expense_id, month="2026-12", limit_amount=limit_amount
        )
        # BR-02: a budget limit is strictly positive.
        assert response.status_code == 422
        assert response.json() == {
            "code": "BUDGET_LIMIT_NOT_POSITIVE",
            "message": "El límite debe ser mayor a cero",
        }
    assert await _list_budgets(client, token, "2026-12") == []


async def test_creation_rejects_duplicate_budget_for_the_same_month(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    expense_id = await _category_id(client, token, "Alimentación")
    first = await _create_budget(
        client, token, category_id=expense_id, month="2026-12", limit_amount="100.00"
    )
    assert first.status_code == 201

    response = await _create_budget(
        client, token, category_id=expense_id, month="2026-12", limit_amount="200.00"
    )

    # BR-20: one budget per category and month.
    assert response.status_code == 409
    assert response.json() == {
        "code": "BUDGET_ALREADY_EXISTS",
        "message": "Ya existe un presupuesto para esa categoría en ese mes",
    }
    rows = await _list_budgets(client, token, "2026-12")
    assert len(rows) == 1
    assert rows[0]["limit_amount"] == "100.00"


async def test_creation_allows_the_same_category_in_another_month(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    expense_id = await _category_id(client, token, "Alimentación")
    december = await _create_budget(
        client, token, category_id=expense_id, month="2026-12", limit_amount="100.00"
    )
    assert december.status_code == 201

    response = await _create_budget(
        client, token, category_id=expense_id, month="2027-01", limit_amount="200.00"
    )

    assert response.status_code == 201
    body = response.json()
    assert body == {
        "id": body["id"],
        "month": "2027-01",
        "category": {
            "id": expense_id,
            "name": "Alimentación",
            "color": "#4648D4",
            "icon_key": "utensils",
            "is_active": True,
        },
        "limit_amount": "200.00",
        "spent_amount": "0.00",
        "percentage": 0.0,
        "status": "ok",
        "currency": "ARS",
    }


# --- editing ----------------------------------------------------------------


async def test_editing_the_limit_persists_and_recomputes_progress(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    expense_id = await _category_id(client, token, "Alimentación")
    account_id = await _create_account(client, token)
    created = await _create_budget(
        client, token, category_id=expense_id, month="2026-12", limit_amount="100.00"
    )
    budget_id = created.json()["id"]
    await _insert_movement(
        client, token, account_id=account_id, category_id=expense_id, amount="40.00",
        transaction_date="2026-12-05",
    )

    response = await client.put(
        f"/api/budgets/{budget_id}",
        headers=_auth(token),
        json={"category_id": expense_id, "month": "2026-12", "limit_amount": "200.00"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["limit_amount"] == "200.00"
    assert body["spent_amount"] == "40.00"
    assert body["percentage"] == 20.0
    assert body["status"] == "ok"

    rows = await _list_budgets(client, token, "2026-12")
    assert rows[0]["limit_amount"] == "200.00"
    assert rows[0]["percentage"] == 20.0


async def test_editing_rejects_non_positive_limit(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    expense_id = await _category_id(client, token, "Alimentación")
    created = await _create_budget(
        client, token, category_id=expense_id, month="2026-12", limit_amount="100.00"
    )
    budget_id = created.json()["id"]

    response = await client.put(
        f"/api/budgets/{budget_id}",
        headers=_auth(token),
        json={"category_id": expense_id, "month": "2026-12", "limit_amount": "0.00"},
    )

    # BR-02: a budget limit is strictly positive.
    assert response.status_code == 422
    assert response.json() == {
        "code": "BUDGET_LIMIT_NOT_POSITIVE",
        "message": "El límite debe ser mayor a cero",
    }
    rows = await _list_budgets(client, token, "2026-12")
    assert rows[0]["limit_amount"] == "100.00"


async def test_editing_rejects_identity_change(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    transport_id = await _category_id(client, token, "Transporte")
    created = await _create_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="100.00"
    )
    budget_id = created.json()["id"]

    category_change = await client.put(
        f"/api/budgets/{budget_id}",
        headers=_auth(token),
        json={"category_id": transport_id, "month": "2026-12", "limit_amount": "500.00"},
    )
    month_change = await client.put(
        f"/api/budgets/{budget_id}",
        headers=_auth(token),
        json={"category_id": food_id, "month": "2027-01", "limit_amount": "500.00"},
    )

    for response in (category_change, month_change):
        assert response.status_code == 422
        assert response.json() == {
            "code": "BUDGET_IDENTITY_IMMUTABLE",
            "message": "Un presupuesto no puede cambiar de categoría ni de mes",
        }

    # The budget is unchanged.
    rows = await _list_budgets(client, token, "2026-12")
    assert len(rows) == 1
    assert rows[0]["category"]["id"] == food_id
    assert rows[0]["month"] == "2026-12"
    assert rows[0]["limit_amount"] == "100.00"


# --- deletion ---------------------------------------------------------------


async def test_deletion_removes_the_budget_from_the_listing(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    expense_id = await _category_id(client, token, "Alimentación")
    created = await _create_budget(
        client, token, category_id=expense_id, month="2026-12", limit_amount="100.00"
    )
    budget_id = created.json()["id"]

    response = await client.delete(f"/api/budgets/{budget_id}", headers=_auth(token))

    assert response.status_code == 204
    assert response.content == b""
    assert await _list_budgets(client, token, "2026-12") == []


# --- progress (BR-21) -------------------------------------------------------


async def _account_id(client: httpx.AsyncClient, token: str, name: str) -> str:
    response = await client.get("/api/accounts", headers=_auth(token))
    assert response.status_code == 200
    for account in response.json():
        if account["name"] == name:
            return account["id"]
    raise AssertionError(f"account {name!r} not found")


async def test_progress_sums_spending_across_accounts(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    transport_id = await _category_id(client, token, "Transporte")
    efectivo_id = await _account_id(client, token, "Efectivo")
    wallet_id = await _create_account(client, token, name="Mercado Pago")
    await _insert_budget(
        client, token, category_id=transport_id, month="2026-12", limit_amount="100.00"
    )
    await _insert_movement(
        client, token, account_id=efectivo_id, category_id=transport_id, amount="30.00",
        transaction_date="2026-12-03",
    )
    await _insert_movement(
        client, token, account_id=wallet_id, category_id=transport_id, amount="20.00",
        transaction_date="2026-12-10",
    )

    rows = await _list_budgets(client, token, "2026-12")

    assert rows[0]["spent_amount"] == "50.00"
    assert rows[0]["percentage"] == 50.0
    assert rows[0]["status"] == "ok"


async def test_progress_below_the_threshold_stays_ok(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    account_id = await _account_id(client, token, "Efectivo")
    await _insert_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="200.00"
    )
    await _insert_movement(
        client, token, account_id=account_id, category_id=food_id, amount="150.00",
        transaction_date="2026-12-05",
    )

    rows = await _list_budgets(client, token, "2026-12")

    assert rows[0]["percentage"] == 75.0
    assert rows[0]["status"] == "ok"


async def test_progress_at_exactly_80_percent_is_warning(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    account_id = await _account_id(client, token, "Efectivo")
    await _insert_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="100.00"
    )
    await _insert_movement(
        client, token, account_id=account_id, category_id=food_id, amount="80.00",
        transaction_date="2026-12-05",
    )

    rows = await _list_budgets(client, token, "2026-12")

    assert rows[0]["percentage"] == 80.0
    assert rows[0]["status"] == "warning"


async def test_progress_at_exactly_100_percent_is_exceeded(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    account_id = await _account_id(client, token, "Efectivo")
    await _insert_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="100.00"
    )
    await _insert_movement(
        client, token, account_id=account_id, category_id=food_id, amount="100.00",
        transaction_date="2026-12-05",
    )

    rows = await _list_budgets(client, token, "2026-12")

    assert rows[0]["percentage"] == 100.0
    assert rows[0]["status"] == "exceeded"


async def test_progress_rounding_boundary_promotes_to_warning(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    account_id = await _account_id(client, token, "Efectivo")
    await _insert_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="100.00"
    )
    await _insert_movement(
        client, token, account_id=account_id, category_id=food_id, amount="79.96",
        transaction_date="2026-12-05",
    )

    rows = await _list_budgets(client, token, "2026-12")

    # The state derives from the rounded percentage: 79.96 displays as 80.0.
    assert rows[0]["percentage"] == 80.0
    assert rows[0]["status"] == "warning"


async def test_progress_without_spending_stays_ok(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    await _insert_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="100.00"
    )

    rows = await _list_budgets(client, token, "2026-12")

    assert rows[0]["spent_amount"] == "0.00"
    assert rows[0]["percentage"] == 0.0
    assert rows[0]["status"] == "ok"


async def test_progress_recomputes_after_a_movement_deletion(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    account_id = await _account_id(client, token, "Efectivo")
    await _insert_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="100.00"
    )
    movement_id = await _insert_movement(
        client, token, account_id=account_id, category_id=food_id, amount="40.00",
        transaction_date="2026-12-05",
    )
    before = await _list_budgets(client, token, "2026-12")
    assert before[0]["spent_amount"] == "40.00"

    response = await client.delete(f"/api/transactions/{movement_id}", headers=_auth(token))
    assert response.status_code == 204

    after = await _list_budgets(client, token, "2026-12")
    assert after[0]["spent_amount"] == "0.00"
    assert after[0]["percentage"] == 0.0
    assert after[0]["status"] == "ok"


async def test_progress_recomputes_after_a_movement_edit(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    transport_id = await _category_id(client, token, "Transporte")
    account_id = await _account_id(client, token, "Efectivo")
    await _insert_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="100.00"
    )
    await _insert_budget(
        client, token, category_id=transport_id, month="2026-12", limit_amount="100.00"
    )
    movement_id = await _insert_movement(
        client, token, account_id=account_id, category_id=food_id, amount="30.00",
        transaction_date="2026-12-05",
    )

    response = await client.put(
        f"/api/transactions/{movement_id}",
        headers=_auth(token),
        json={
            "type": "expense",
            "amount": "30.00",
            "transaction_date": "2026-12-05",
            "account_id": account_id,
            "category_id": transport_id,
        },
    )
    assert response.status_code == 200

    rows = await _list_budgets(client, token, "2026-12")
    by_name = {row["category"]["name"]: row for row in rows}
    # The edit moves its effect: the first budget drops it, the other gains it.
    assert by_name["Alimentación"]["spent_amount"] == "0.00"
    assert by_name["Transporte"]["spent_amount"] == "30.00"


# --- listing ----------------------------------------------------------------


async def test_listing_orders_by_percentage_descending(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _account_id(client, token, "Efectivo")
    for name, spent in (("Alimentación", "40.00"), ("Transporte", "95.00"), ("Compras", "120.00")):
        category_id = await _category_id(client, token, name)
        await _insert_budget(
            client, token, category_id=category_id, month="2026-12", limit_amount="100.00"
        )
        await _insert_movement(
            client, token, account_id=account_id, category_id=category_id, amount=spent,
            transaction_date="2026-12-05",
        )

    rows = await _list_budgets(client, token, "2026-12")

    assert [row["percentage"] for row in rows] == [120.0, 95.0, 40.0]
    assert [row["status"] for row in rows] == ["exceeded", "warning", "ok"]


async def test_listing_returns_an_empty_list_for_a_month_without_budgets(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    await _insert_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="100.00"
    )

    assert await _list_budgets(client, token, "2026-11") == []


async def test_listing_keeps_the_budget_of_an_archived_category(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    account_id = await _account_id(client, token, "Efectivo")
    await _insert_budget(
        client, token, category_id=food_id, month="2026-12", limit_amount="100.00"
    )
    await _insert_movement(
        client, token, account_id=account_id, category_id=food_id, amount="50.00",
        transaction_date="2026-12-05",
    )
    await _set_category_inactive(client, token, food_id)

    rows = await _list_budgets(client, token, "2026-12")

    assert len(rows) == 1
    assert rows[0]["category"]["id"] == food_id
    assert rows[0]["category"]["name"] == "Alimentación"
    assert rows[0]["category"]["is_active"] is False
    assert rows[0]["spent_amount"] == "50.00"
    assert rows[0]["percentage"] == 50.0


async def test_listing_rejects_a_malformed_month(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")

    malformed = await client.get(
        "/api/budgets", params={"month": "2026-13"}, headers=_auth(token)
    )
    missing = await client.get("/api/budgets", headers=_auth(token))

    for response in (malformed, missing):
        assert response.status_code == 422
        assert response.json() == {"code": "VALIDATION_ERROR", "message": "Datos inválidos"}


# --- demo account (US-02) ---------------------------------------------------


async def _demo_token(client: httpx.AsyncClient) -> str:
    response = await client.post("/api/auth/demo")
    assert response.status_code == 200
    return response.json()["access_token"]


async def test_demo_budgets_cover_the_three_alert_states(client: httpx.AsyncClient) -> None:
    token = await _demo_token(client)
    month = date.today().strftime("%Y-%m")

    rows = await _list_budgets(client, token, month)

    # The limits are calibrated against the deterministic month-0 seeds.
    assert {row["category"]["name"]: row["spent_amount"] for row in rows} == {
        "Alimentación": "96700.00",
        "Transporte": "9800.00",
        "Suscripciones": "8400.00",
    }
    assert {row["category"]["name"]: (row["percentage"], row["status"]) for row in rows} == {
        "Alimentación": (74.4, "ok"),
        "Transporte": (81.7, "warning"),
        "Suscripciones": (120.0, "exceeded"),
    }


async def test_demo_budget_mutations_are_blocked(client: httpx.AsyncClient) -> None:
    token = await _demo_token(client)
    month = date.today().strftime("%Y-%m")
    rows = await _list_budgets(client, token, month)
    category_id = rows[0]["category"]["id"]
    budget_id = rows[0]["id"]

    created = await _create_budget(
        client, token, category_id=category_id, month=month, limit_amount="1.00"
    )
    updated = await client.put(
        f"/api/budgets/{budget_id}",
        headers=_auth(token),
        json={"category_id": category_id, "month": month, "limit_amount": "1.00"},
    )
    deleted = await client.delete(f"/api/budgets/{budget_id}", headers=_auth(token))

    for response in (created, updated, deleted):
        assert response.status_code == 403
        assert response.json() == {
            "code": "DEMO_READ_ONLY",
            "message": "La cuenta demo es de solo lectura",
        }


async def test_copy_previous_budgets_copies_active_skips_existing_and_archived(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    food_id = await _category_id(client, token, "Alimentación")
    transport_id = await _category_id(client, token, "Transporte")
    health_id = await _category_id(client, token, "Salud")

    # Seed 3 budgets in 2026-12 (crosses year boundary into 2027-01).
    for category_id, limit_amount in (
        (food_id, "100000.00"),
        (transport_id, "40000.00"),
        (health_id, "25000.00"),
    ):
        created = await _create_budget(
            client, token, category_id=category_id, month="2026-12", limit_amount=limit_amount
        )
        assert created.status_code == 201

    # Archive Salud and pre-create Alimentación in 2027-01.
    await _set_category_inactive(client, token, health_id)
    existing_target = await _create_budget(
        client, token, category_id=food_id, month="2027-01", limit_amount="150000.00"
    )
    assert existing_target.status_code == 201

    copied = await client.post(
        "/api/budgets/copy-previous",
        headers=_auth(token),
        json={"month": "2027-01"},
    )
    assert copied.status_code == 201
    body = copied.json()
    assert body["skipped"] == 2
    assert len(body["created"]) == 1
    assert body["created"][0]["category"]["id"] == transport_id
    assert body["created"][0]["limit_amount"] == "40000.00"

    # Repeating is idempotent and leaves the existing 150000.00 limit intact.
    second = await client.post(
        "/api/budgets/copy-previous",
        headers=_auth(token),
        json={"month": "2027-01"},
    )
    assert second.status_code == 201
    assert second.json() == {"created": [], "skipped": 3}


async def test_copy_previous_budgets_is_blocked_for_demo(client: httpx.AsyncClient) -> None:
    token = await _demo_token(client)
    month = date.today().strftime("%Y-%m")

    response = await client.post(
        "/api/budgets/copy-previous",
        headers=_auth(token),
        json={"month": month},
    )

    assert response.status_code == 403
    assert response.json()["code"] == "DEMO_READ_ONLY"
