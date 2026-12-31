"""Live-DB integration tests for the dashboard aggregates (spec: dashboard).

Requires the Compose PostgreSQL (`docker compose up -d`); shared fixtures live
in ``tests/conftest.py``. Edge-month history is seeded through direct SQL where
the API is not the subject under test (the change-04 ``_insert_movement`` precedent).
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


async def _create_account(
    client: httpx.AsyncClient,
    token: str,
    name: str = "Billetera",
    initial_balance: str = "0.00",
) -> str:
    response = await client.post(
        "/api/accounts",
        headers=_auth(token),
        json={
            "name": name,
            "type": "wallet",
            "icon_key": "generic_wallet",
            "initial_balance": initial_balance,
        },
    )
    assert response.status_code == 201
    return response.json()["id"]


async def _category_id(client: httpx.AsyncClient, token: str, name: str) -> str:
    response = await client.get("/api/categories", headers=_auth(token))
    assert response.status_code == 200
    for category in response.json():
        if category["name"] == name:
            return category["id"]
    raise AssertionError(f"seeded category {name!r} not found")


async def _insert_movement(
    client: httpx.AsyncClient,
    token: str,
    *,
    account_id: str,
    category_id: str,
    movement_type: str,
    amount: str,
    transaction_date: str,
) -> str:
    """Insert a movement through direct SQL (change-03 ``engine.begin()`` pattern)."""
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    async with engine.begin() as conn:
        result = await conn.execute(
            text(
                "INSERT INTO transactions "
                "(user_id, account_id, category_id, type, amount, transaction_date) "
                "VALUES (:u, :a, :c, :t, :am, :d) "
                "RETURNING id"
            ),
            {
                "u": uuid.UUID(owner_id),
                "a": uuid.UUID(account_id),
                "c": uuid.UUID(category_id),
                "t": movement_type,
                "am": Decimal(amount),
                "d": date.fromisoformat(transaction_date),
            },
        )
        return str(result.scalar_one())


async def _set_inactive(client: httpx.AsyncClient, token: str, account_id: str) -> None:
    """Produce the archived state via direct SQL."""
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    async with engine.begin() as conn:
        await conn.execute(
            text("UPDATE accounts SET is_active = false WHERE id = :id AND user_id = :u"),
            {"id": uuid.UUID(account_id), "u": uuid.UUID(owner_id)},
        )


async def _kpis(client: httpx.AsyncClient, token: str, month: str) -> dict:
    response = await client.get(
        "/api/dashboard/kpis", params={"month": month}, headers=_auth(token)
    )
    assert response.status_code == 200
    return response.json()


# --- KPI sums and Balance Total (BR-22, BR-10) -------------------------------


async def test_kpis_month_sums_match_seeded_movements(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    income_id = await _category_id(client, token, "Sueldo")
    expense_id = await _category_id(client, token, "Alimentación")

    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="1100000.00",
        transaction_date="2026-12-05",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="614500.00",
        transaction_date="2026-12-10",
    )
    # A movement outside the selected month must not leak in.
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="999.00",
        transaction_date="2026-11-30",
    )

    body = await _kpis(client, token, "2026-12")

    assert body["month"] == "2026-12"
    assert body["income"] == "1100000.00"
    assert body["expense"] == "614500.00"
    assert body["savings"] == "485500.00"


async def test_kpis_savings_can_be_negative(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    income_id = await _category_id(client, token, "Sueldo")
    expense_id = await _category_id(client, token, "Alimentación")

    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="500.00",
        transaction_date="2026-12-05",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="800.00",
        transaction_date="2026-12-06",
    )

    body = await _kpis(client, token, "2026-12")

    assert body["savings"] == "-300.00"


async def test_kpis_balance_total_covers_every_account(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    # The seeded starter account "Efectivo" stays movement-less (BR-13).
    account_id = await _create_account(
        client, token, name="Billetera", initial_balance="1000.00"
    )
    income_id = await _category_id(client, token, "Sueldo")
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="500.00",
        transaction_date="2026-12-05",
    )
    # BR-10: archiving keeps the account in historical calculations.
    await _set_inactive(client, token, account_id)

    body = await _kpis(client, token, "2026-12")

    # 1000.00 initial + 500.00 income on the archived account, 0.00 on the
    # movement-less starter account.
    assert body["balance_total"] == "1500.00"
    # Only "Efectivo" is still active.
    assert body["active_accounts"] == 1


# --- Month-over-month variation (BR-23, D3) ---------------------------------


async def test_variation_computes_against_previous_month(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    income_id = await _category_id(client, token, "Sueldo")
    expense_id = await _category_id(client, token, "Alimentación")

    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="1000000.00",
        transaction_date="2026-11-05",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="400000.00",
        transaction_date="2026-11-06",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="1150000.00",
        transaction_date="2026-12-05",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="380000.00",
        transaction_date="2026-12-06",
    )

    body = await _kpis(client, token, "2026-12")

    assert body["income_variation"] == 15
    assert body["expense_variation"] == -5


async def test_variation_is_null_when_previous_month_is_zero(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    income_id = await _category_id(client, token, "Sueldo")
    # November has no income at all: previous month income is 0.
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="500000.00",
        transaction_date="2026-12-05",
    )

    body = await _kpis(client, token, "2026-12")

    assert body["income_variation"] is None


async def test_variation_is_zero_when_both_months_are_zero(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    expense_id = await _category_id(client, token, "Alimentación")
    # Expenses only: income is 0 in both the previous and the current month.
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="200.00",
        transaction_date="2026-12-05",
    )

    body = await _kpis(client, token, "2026-12")

    assert body["income_variation"] == 0


async def test_variation_null_rule_covers_negative_savings(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    income_id = await _category_id(client, token, "Sueldo")
    expense_id = await _category_id(client, token, "Alimentación")

    # November balances to savings of exactly 0.00.
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="100.00",
        transaction_date="2026-11-05",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="100.00",
        transaction_date="2026-11-06",
    )
    # December saves -500.00: 0 previous with a non-zero (negative) actual
    # must be null, never a division by zero (BR-23, D3 generalization).
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="500.00",
        transaction_date="2026-12-05",
    )

    body = await _kpis(client, token, "2026-12")

    assert body["savings"] == "-500.00"
    assert body["savings_variation"] is None


# --- Continuous evolution series (BR-24, D13) -------------------------------


async def _evolution(client: httpx.AsyncClient, token: str, month: str) -> dict:
    response = await client.get(
        "/api/dashboard/evolution", params={"month": month}, headers=_auth(token)
    )
    assert response.status_code == 200
    return response.json()


async def test_evolution_spans_six_months_ending_at_the_selection(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")

    body = await _evolution(client, token, "2026-12")

    assert body["month"] == "2026-12"
    assert [point["month"] for point in body["series"]] == [
        "2026-07",
        "2026-08",
        "2026-09",
        "2026-10",
        "2026-11",
        "2026-12",
    ]


async def test_evolution_fills_months_without_movements_with_explicit_zeros(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    income_id = await _category_id(client, token, "Sueldo")
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="500.00",
        transaction_date="2026-12-05",
    )

    body = await _evolution(client, token, "2026-12")

    september = next(point for point in body["series"] if point["month"] == "2026-09")
    assert september["income"] == "0.00"
    assert september["expense"] == "0.00"


async def test_evolution_crosses_the_year_boundary_for_a_january_selection(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")

    body = await _evolution(client, token, "2027-01")

    assert [point["month"] for point in body["series"]] == [
        "2026-08",
        "2026-09",
        "2026-10",
        "2026-11",
        "2026-12",
        "2027-01",
    ]


async def test_evolution_month_totals_match_seeded_movements(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    income_id = await _category_id(client, token, "Sueldo")
    expense_id = await _category_id(client, token, "Alimentación")

    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="1150000.00",
        transaction_date="2026-11-05",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="400000.00",
        transaction_date="2026-11-06",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="500000.00",
        transaction_date="2026-10-05",
    )

    body = await _evolution(client, token, "2026-12")

    points = {point["month"]: point for point in body["series"]}
    assert points["2026-11"]["income"] == "1150000.00"
    assert points["2026-11"]["expense"] == "400000.00"
    assert points["2026-10"]["income"] == "500000.00"
    assert points["2026-10"]["expense"] == "0.00"


# --- Expense distribution by category (D2, D4) ------------------------------


async def _distribution(client: httpx.AsyncClient, token: str, month: str) -> dict:
    response = await client.get(
        "/api/dashboard/expenses-by-category", params={"month": month}, headers=_auth(token)
    )
    assert response.status_code == 200
    return response.json()


async def test_distribution_orders_slices_by_spend_with_percentages(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    amounts_by_category = {"Alimentación": "600.00", "Transporte": "300.00", "Compras": "100.00"}
    for name, amount in amounts_by_category.items():
        await _insert_movement(
            client,
            token,
            account_id=account_id,
            category_id=await _category_id(client, token, name),
            movement_type="expense",
            amount=amount,
            transaction_date="2026-12-05",
        )

    body = await _distribution(client, token, "2026-12")

    assert body["month"] == "2026-12"
    names = [item["name"] for item in body["items"]]
    assert names == ["Alimentación", "Transporte", "Compras"]
    assert [item["amount"] for item in body["items"]] == ["600.00", "300.00", "100.00"]
    assert [item["percentage"] for item in body["items"]] == [60.0, 30.0, 10.0]


async def test_distribution_omits_categories_without_spending(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=await _category_id(client, token, "Alimentación"),
        movement_type="expense",
        amount="100.00",
        transaction_date="2026-12-05",
    )

    body = await _distribution(client, token, "2026-12")

    names = [item["name"] for item in body["items"]]
    assert names == ["Alimentación"]
    assert "Transporte" not in names
    assert "Vivienda y Servicios" not in names


async def test_distribution_returns_an_empty_list_for_a_month_without_expenses(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    # Income only: nothing to distribute.
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=await _category_id(client, token, "Sueldo"),
        movement_type="income",
        amount="1000.00",
        transaction_date="2026-12-05",
    )

    body = await _distribution(client, token, "2026-12")

    assert body["items"] == []


# --- Ownership, auth and validation guards (D13) -----------------------------


async def test_aggregates_are_isolated_between_users(client: httpx.AsyncClient) -> None:
    token_a, _ = await _register(client, "ana@example.com")
    token_b, _ = await _register(client, "beto@example.com")
    account_a = await _create_account(client, token_a)
    account_b = await _create_account(client, token_b)
    await _insert_movement(
        client,
        token_a,
        account_id=account_a,
        category_id=await _category_id(client, token_a, "Sueldo"),
        movement_type="income",
        amount="1000.00",
        transaction_date="2026-12-05",
    )
    await _insert_movement(
        client,
        token_b,
        account_id=account_b,
        category_id=await _category_id(client, token_b, "Sueldo"),
        movement_type="income",
        amount="250.00",
        transaction_date="2026-12-05",
    )
    await _insert_movement(
        client,
        token_b,
        account_id=account_b,
        category_id=await _category_id(client, token_b, "Compras"),
        movement_type="expense",
        amount="250.00",
        transaction_date="2026-12-06",
    )

    kpis_a = await _kpis(client, token_a, "2026-12")
    kpis_b = await _kpis(client, token_b, "2026-12")
    evolution_a = await _evolution(client, token_a, "2026-12")
    evolution_b = await _evolution(client, token_b, "2026-12")
    distribution_a = await _distribution(client, token_a, "2026-12")
    distribution_b = await _distribution(client, token_b, "2026-12")

    assert kpis_a["income"] == "1000.00"
    assert kpis_b["income"] == "250.00"
    december_a = next(p for p in evolution_a["series"] if p["month"] == "2026-12")
    december_b = next(p for p in evolution_b["series"] if p["month"] == "2026-12")
    assert december_a["income"] == "1000.00"
    assert december_b["income"] == "250.00"
    # A has no expenses; B's spending never leaks into A's distribution.
    assert distribution_a["items"] == []
    assert [item["name"] for item in distribution_b["items"]] == ["Compras"]


async def test_dashboard_endpoints_require_authentication(client: httpx.AsyncClient) -> None:
    for path in (
        "/api/dashboard/kpis",
        "/api/dashboard/evolution",
        "/api/dashboard/expenses-by-category",
    ):
        response = await client.get(path, params={"month": "2026-12"})
        assert response.status_code == 401
        assert response.json()["code"] == "UNAUTHORIZED"


async def test_dashboard_endpoints_reject_a_malformed_month(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    for path in (
        "/api/dashboard/kpis",
        "/api/dashboard/evolution",
        "/api/dashboard/expenses-by-category",
    ):
        for bad_month in ("2026-13", "2026-1", "diciembre", "0000-01", "9999-12"):
            response = await client.get(path, params={"month": bad_month}, headers=_auth(token))
            assert response.status_code == 422, (path, bad_month)
            assert response.json()["code"] == "VALIDATION_ERROR"


async def test_demo_token_can_read_all_three_aggregates(client: httpx.AsyncClient) -> None:
    response = await client.post("/api/auth/demo")
    assert response.status_code == 200
    token = response.json()["access_token"]
    # The demo seed spans the last six months, including the current one.
    today = date.today()
    month = f"{today.year:04d}-{today.month:02d}"

    for path in (
        "/api/dashboard/kpis",
        "/api/dashboard/evolution",
        "/api/dashboard/expenses-by-category",
    ):
        response = await client.get(path, params={"month": month}, headers=_auth(token))
        assert response.status_code == 200, path

    body = await _kpis(client, token, month)
    assert body["active_accounts"] >= 1


async def test_variation_negative_previous_savings_keeps_correct_sign(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    income_id = await _category_id(client, token, "Sueldo")
    expense_id = await _category_id(client, token, "Alimentación")

    # October: -100.00 savings (expense 100).
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="100.00",
        transaction_date="2026-10-10",
    )
    # November: +100.00 savings (income 100) => +200% improvement from -100.
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="100.00",
        transaction_date="2026-11-10",
    )
    # December: -200.00 savings (expense 200) after +100 => -300%, and let's also
    # verify negative -> more negative in a dedicated check via January.
    nov = await _kpis(client, token, "2026-11")
    assert nov["savings"] == "100.00"
    assert nov["savings_variation"] == 200.0

    # December: -200.00 savings (expense 200); January: -300.00 savings => -50%
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="200.00",
        transaction_date="2026-12-10",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="300.00",
        transaction_date="2027-01-10",
    )
    jan = await _kpis(client, token, "2027-01")
    assert jan["savings"] == "-300.00"
    assert jan["savings_variation"] == -50.0


async def test_transfers_do_not_distort_kpis_evolution_or_distribution(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    origin = await _create_account(client, token, name="Galicia", initial_balance="1000.00")
    dest = await _create_account(client, token, name="MP", initial_balance="500.00")
    income_id = await _category_id(client, token, "Sueldo")
    expense_id = await _category_id(client, token, "Alimentación")

    await _insert_movement(
        client,
        token,
        account_id=origin,
        category_id=income_id,
        movement_type="income",
        amount="2000.00",
        transaction_date="2026-12-05",
    )
    await _insert_movement(
        client,
        token,
        account_id=origin,
        category_id=expense_id,
        movement_type="expense",
        amount="400.00",
        transaction_date="2026-12-06",
    )

    transfer = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "900.00",
            "transaction_date": "2026-12-10",
            "account_id": origin,
            "destination_account_id": dest,
            "description": "Pase interno",
        },
    )
    assert transfer.status_code == 201

    kpis = await _kpis(client, token, "2026-12")
    assert kpis["income"] == "2000.00"
    assert kpis["expense"] == "400.00"
    assert kpis["savings"] == "1600.00"
    # Total balance = 1000 + 500 + 2000 - 400 = 3100.00 (invariant under transfer).
    assert kpis["balance_total"] == "3100.00"

    evo = await _evolution(client, token, "2026-12")
    dec = evo["series"][-1]
    assert dec == {"month": "2026-12", "income": "2000.00", "expense": "400.00"}

    dist_res = await client.get(
        "/api/dashboard/expenses-by-category",
        params={"month": "2026-12"},
        headers=_auth(token),
    )
    assert dist_res.status_code == 200
    assert len(dist_res.json()["items"]) == 1
    assert dist_res.json()["items"][0]["amount"] == "400.00"


# --- automatic SQL insights (v2) --------------------------------------------


async def test_insights_detect_category_spike_and_savings_rate(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token)
    income_id = await _category_id(client, token, "Sueldo")
    food_id = await _category_id(client, token, "Alimentación")

    for prior_date in ("2026-09-10", "2026-10-10", "2026-11-10"):
        await _insert_movement(
            client,
            token,
            account_id=account_id,
            category_id=food_id,
            movement_type="expense",
            amount="100.00",
            transaction_date=prior_date,
        )

    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=food_id,
        movement_type="expense",
        amount="200.00",
        transaction_date="2026-12-05",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="500.00",
        transaction_date="2026-12-01",
    )

    response = await client.get(
        "/api/dashboard/insights",
        params={"month": "2026-12"},
        headers=_auth(token),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["month"] == "2026-12"
    by_kind = {item["kind"]: item for item in body["items"]}
    assert "category_spike" in by_kind
    assert by_kind["category_spike"]["percentage"] == 100.0
    assert "Alimentación" in by_kind["category_spike"]["description"]
    assert "savings_rate" in by_kind
    assert by_kind["savings_rate"]["percentage"] == 60.0

    # Demo token can also read insights.
    demo_token = (await client.post("/api/auth/demo")).json()["access_token"]
    today = date.today()
    demo_res = await client.get(
        "/api/dashboard/insights",
        params={"month": f"{today.year:04d}-{today.month:02d}"},
        headers=_auth(demo_token),
    )
    assert demo_res.status_code == 200
