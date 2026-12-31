"""Live-DB integration tests for the transactions API (spec: transactions).

Requires the Compose PostgreSQL (`docker compose up -d`); shared fixtures live
in ``tests/conftest.py``. Movements are seeded through direct SQL where the API
is not the subject under test (balance and archive seams).
"""

import csv
import io
import uuid
from datetime import date
from decimal import Decimal

import httpx
from sqlalchemy import text

from app.application.balances import current_balances
from app.domain.catalogs import DEMO_TRANSACTIONS
from app.infrastructure.db.session import SessionLocal, engine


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
    description: str | None = None,
) -> str:
    """Insert a movement through direct SQL (change-03 ``engine.begin()`` pattern)."""
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    async with engine.begin() as conn:
        result = await conn.execute(
            text(
                "INSERT INTO transactions "
                "(user_id, account_id, category_id, type, amount, transaction_date, description) "
                "VALUES (:u, :a, :c, :t, :am, :d, :desc) "
                "RETURNING id"
            ),
            {
                "u": uuid.UUID(owner_id),
                "a": uuid.UUID(account_id),
                "c": uuid.UUID(category_id),
                "t": movement_type,
                "am": Decimal(amount),
                "d": date.fromisoformat(transaction_date),
                "desc": description,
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


async def _list_accounts(client: httpx.AsyncClient, token: str) -> list[dict]:
    response = await client.get("/api/accounts", headers=_auth(token))
    assert response.status_code == 200
    return response.json()


# --- balances (BR-08) -------------------------------------------------------


async def test_balance_is_initial_plus_income_minus_expense(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Billetera", initial_balance="1000.00")
    income_id = await _category_id(client, token, "Sueldo")
    expense_id = await _category_id(client, token, "Alimentación")

    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="500.00",
        transaction_date="2026-12-01",
    )
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=expense_id,
        movement_type="expense",
        amount="200.00",
        transaction_date="2026-12-02",
    )

    listing = await _list_accounts(client, token)
    balances = {account["name"]: account["current_balance"] for account in listing}

    assert balances["Billetera"] == "1300.00"
    # Without movements the balance equals the initial balance.
    assert balances["Efectivo"] == "0.00"


async def test_balance_counts_moves_of_accounts_set_inactive(client: httpx.AsyncClient) -> None:
    token, user_id = await _register(client, "ana@example.com")
    active_id = await _create_account(client, token, name="Activa", initial_balance="100.00")
    archived_id = await _create_account(client, token, name="Archivada", initial_balance="100.00")
    income_id = await _category_id(client, token, "Sueldo")

    await _insert_movement(
        client,
        token,
        account_id=active_id,
        category_id=income_id,
        movement_type="income",
        amount="40.00",
        transaction_date="2026-12-01",
    )
    await _insert_movement(
        client,
        token,
        account_id=archived_id,
        category_id=income_id,
        movement_type="income",
        amount="250.00",
        transaction_date="2026-12-01",
    )
    await _set_inactive(client, token, archived_id)

    listing = await _list_accounts(client, token)
    names = {account["name"] for account in listing}
    balances = {account["name"]: account["current_balance"] for account in listing}

    # The archived account is excluded, and its movements never leak into others.
    assert names == {"Efectivo", "Activa"}
    assert balances["Activa"] == "140.00"

    # BR-08/D7: the aggregation still computes archived accounts (BR-10 keeps
    # them in historical calculations).
    async with SessionLocal() as session:
        service_balances = await current_balances(session, uuid.UUID(user_id))
    assert service_balances[uuid.UUID(archived_id)] == Decimal("350.00")
    assert service_balances[uuid.UUID(active_id)] == Decimal("140.00")


# --- archive contract on accounts (BR-10, change-03 D4) ----------------------


async def _account_state(client: httpx.AsyncClient, account_id: str) -> tuple[bool | None, int]:
    """Return (is_active, movement count) straight from SQL, or (None, 0) if gone."""
    async with engine.begin() as conn:
        is_active = await conn.scalar(
            text("SELECT is_active FROM accounts WHERE id = :id"), {"id": uuid.UUID(account_id)}
        )
        movements = await conn.scalar(
            text("SELECT count(*) FROM transactions WHERE account_id = :id"),
            {"id": uuid.UUID(account_id)},
        )
    return is_active, int(movements)


async def test_archive_account_with_history_returns_200_and_keeps_row(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Con historia")
    income_id = await _category_id(client, token, "Sueldo")
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=income_id,
        movement_type="income",
        amount="100.00",
        transaction_date="2026-12-01",
    )

    response = await client.delete(f"/api/accounts/{account_id}", headers=_auth(token))

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Con historia"
    assert body["is_active"] is False

    # The row stays archived and the default listing excludes it.
    listing = await _list_accounts(client, token)
    assert "Con historia" not in {account["name"] for account in listing}
    is_active, movements = await _account_state(client, account_id)
    assert is_active is False
    # BR-10: the history is never destroyed.
    assert movements == 1


async def test_archive_account_without_history_deletes_row_with_204(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Borrable")

    response = await client.delete(f"/api/accounts/{account_id}", headers=_auth(token))

    assert response.status_code == 204
    assert response.content == b""
    assert "Borrable" not in {account["name"] for account in await _list_accounts(client, token)}
    is_active, movements = await _account_state(client, account_id)
    assert is_active is None
    assert movements == 0


# --- archive contract on categories (BR-14, change-03 D4) --------------------


async def _category_state(client: httpx.AsyncClient, category_id: str) -> tuple[bool | None, int]:
    """Return (is_active, movement count) straight from SQL, or (None, 0) if gone."""
    async with engine.begin() as conn:
        is_active = await conn.scalar(
            text("SELECT is_active FROM categories WHERE id = :id"), {"id": uuid.UUID(category_id)}
        )
        movements = await conn.scalar(
            text("SELECT count(*) FROM transactions WHERE category_id = :id"),
            {"id": uuid.UUID(category_id)},
        )
    return is_active, int(movements)


async def _list_category_names(client: httpx.AsyncClient, token: str) -> set[str]:
    response = await client.get("/api/categories", headers=_auth(token))
    assert response.status_code == 200
    return {category["name"] for category in response.json()}


async def test_category_archive_with_history_returns_200_and_keeps_row(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Billetera")
    category_id = await _category_id(client, token, "Alimentación")
    await _insert_movement(
        client,
        token,
        account_id=account_id,
        category_id=category_id,
        movement_type="expense",
        amount="100.00",
        transaction_date="2026-12-01",
    )

    response = await client.delete(f"/api/categories/{category_id}", headers=_auth(token))

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Alimentación"
    assert body["type"] == "expense"
    assert body["is_active"] is False

    # The row stays archived and the default listing excludes it.
    assert "Alimentación" not in await _list_category_names(client, token)
    is_active, movements = await _category_state(client, category_id)
    assert is_active is False
    # BR-14: the history is never destroyed.
    assert movements == 1


async def test_category_archive_without_history_deletes_row_with_204(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    category_id = await _category_id(client, token, "Otros gastos")

    response = await client.delete(f"/api/categories/{category_id}", headers=_auth(token))

    assert response.status_code == 204
    assert response.content == b""
    assert "Otros gastos" not in await _list_category_names(client, token)
    is_active, movements = await _category_state(client, category_id)
    assert is_active is None
    assert movements == 0


# --- ownership (BR-04/05) and creation (BR-16) ------------------------------


async def _create_transaction(
    client: httpx.AsyncClient,
    token: str,
    *,
    account_id: str,
    category_id: str,
    movement_type: str = "expense",
    amount: str = "100.00",
    transaction_date: str = "2026-12-01",
    description: str | None = None,
) -> httpx.Response:
    return await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": movement_type,
            "amount": amount,
            "transaction_date": transaction_date,
            "account_id": account_id,
            "category_id": category_id,
            "description": description,
        },
    )


async def _list_transactions(
    client: httpx.AsyncClient, token: str, **params: str | int
) -> dict:
    response = await client.get("/api/transactions", headers=_auth(token), params=params)
    assert response.status_code == 200
    return response.json()


async def _set_category_inactive(client: httpx.AsyncClient, token: str, category_id: str) -> None:
    """Produce the archived category state via direct SQL."""
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    async with engine.begin() as conn:
        await conn.execute(
            text("UPDATE categories SET is_active = false WHERE id = :id AND user_id = :u"),
            {"id": uuid.UUID(category_id), "u": uuid.UUID(owner_id)},
        )


async def test_ownership_listing_returns_only_own_transactions(
    client: httpx.AsyncClient,
) -> None:
    token_a, _ = await _register(client, "ana@example.com")
    token_b, _ = await _register(client, "beto@example.com")
    account_a = await _create_account(client, token_a, name="Caja A")
    account_b = await _create_account(client, token_b, name="Caja B")
    category_a = await _category_id(client, token_a, "Sueldo")
    category_b = await _category_id(client, token_b, "Sueldo")

    await _create_transaction(
        client,
        token_a,
        account_id=account_a,
        category_id=category_a,
        movement_type="income",
        description="Ingreso de Ana",
    )
    await _create_transaction(
        client,
        token_b,
        account_id=account_b,
        category_id=category_b,
        movement_type="income",
        description="Ingreso de Beto",
    )

    page_a = await _list_transactions(client, token_a)
    page_b = await _list_transactions(client, token_b)

    assert [item["description"] for item in page_a["items"]] == ["Ingreso de Ana"]
    assert [item["description"] for item in page_b["items"]] == ["Ingreso de Beto"]


async def test_ownership_foreign_transaction_id_is_rejected(
    client: httpx.AsyncClient,
) -> None:
    token_a, _ = await _register(client, "ana@example.com")
    token_b, _ = await _register(client, "beto@example.com")
    account_b = await _create_account(client, token_b, name="Caja B")
    category_b = await _category_id(client, token_b, "Sueldo")
    created = await _create_transaction(
        client,
        token_b,
        account_id=account_b,
        category_id=category_b,
        movement_type="income",
        description="De Beto",
    )
    transaction_id = created.json()["id"]

    put_response = await client.put(
        f"/api/transactions/{transaction_id}",
        headers=_auth(token_a),
        json={
            "type": "income",
            "amount": "1.00",
            "transaction_date": "2026-12-01",
            "account_id": account_b,
            "category_id": category_b,
            "description": "Robado",
        },
    )
    delete_response = await client.delete(
        f"/api/transactions/{transaction_id}", headers=_auth(token_a)
    )

    for response in (put_response, delete_response):
        assert response.status_code == 404
        assert response.json() == {
            "code": "TRANSACTION_NOT_FOUND",
            "message": "El movimiento no existe",
        }

    # The foreign row is unchanged and still listed for its owner.
    assert (await _list_transactions(client, token_b))["items"][0]["description"] == "De Beto"


async def test_create_transaction_returns_201_with_nested_refs(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Banco")
    category_id = await _category_id(client, token, "Alimentación")

    response = await _create_transaction(
        client,
        token,
        account_id=account_id,
        category_id=category_id,
        movement_type="expense",
        amount="123.45",
        transaction_date="2026-12-05",
        description="Café de especialidad",
    )

    assert response.status_code == 201
    body = response.json()
    assert body["type"] == "expense"
    assert body["amount"] == "123.45"
    assert body["currency"] == "ARS"
    assert body["transaction_date"] == "2026-12-05"
    assert body["description"] == "Café de especialidad"
    assert body["account"] == {"id": account_id, "name": "Banco", "icon_key": "generic_wallet"}
    category = body["category"]
    assert category["id"] == category_id
    assert category["name"] == "Alimentación"
    assert category["type"] == "expense"
    assert set(category) == {"id", "name", "type", "color", "icon_key"}


async def test_create_transaction_rejects_category_type_mismatch(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Banco")
    expense_category = await _category_id(client, token, "Alimentación")

    response = await _create_transaction(
        client,
        token,
        account_id=account_id,
        category_id=expense_category,
        movement_type="income",
    )

    assert response.status_code == 422
    assert response.json()["code"] == "TRANSACTION_TYPE_MISMATCH"
    assert (await _list_transactions(client, token))["total"] == 0


async def test_create_transaction_rejects_inactive_account(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Archivada")
    category_id = await _category_id(client, token, "Alimentación")
    await _set_inactive(client, token, account_id)

    response = await _create_transaction(
        client, token, account_id=account_id, category_id=category_id
    )

    assert response.status_code == 422
    assert response.json()["code"] == "TRANSACTION_ACCOUNT_INACTIVE"
    assert (await _list_transactions(client, token))["total"] == 0


async def test_create_transaction_rejects_inactive_category(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Banco")
    category_id = await _category_id(client, token, "Alimentación")
    await _set_category_inactive(client, token, category_id)

    response = await _create_transaction(
        client, token, account_id=account_id, category_id=category_id
    )

    assert response.status_code == 422
    assert response.json()["code"] == "TRANSACTION_CATEGORY_INACTIVE"
    assert (await _list_transactions(client, token))["total"] == 0


async def test_create_transaction_rejects_unknown_or_foreign_refs(
    client: httpx.AsyncClient,
) -> None:
    token_a, _ = await _register(client, "ana@example.com")
    token_b, _ = await _register(client, "beto@example.com")
    account_a = await _create_account(client, token_a, name="Caja A")
    category_a = await _category_id(client, token_a, "Alimentación")
    account_b = await _create_account(client, token_b, name="Caja B")
    category_b = await _category_id(client, token_b, "Alimentación")

    unknown_account = await _create_transaction(
        client,
        token_a,
        account_id=str(uuid.uuid4()),
        category_id=category_a,
    )
    foreign_account = await _create_transaction(
        client,
        token_a,
        account_id=account_b,
        category_id=category_a,
    )
    foreign_category = await _create_transaction(
        client,
        token_a,
        account_id=account_a,
        category_id=category_b,
    )

    # BR-05: unknown and foreign ids share the same no-leak envelope.
    for response in (unknown_account, foreign_account):
        assert response.status_code == 404
        assert response.json() == {
            "code": "ACCOUNT_NOT_FOUND",
            "message": "La cuenta no existe",
        }
    assert foreign_category.status_code == 404
    assert foreign_category.json() == {
        "code": "CATEGORY_NOT_FOUND",
        "message": "La categoría no existe",
    }
    assert (await _list_transactions(client, token_a))["total"] == 0


async def test_create_transaction_rejects_non_positive_amount(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Banco")
    category_id = await _category_id(client, token, "Alimentación")

    zero = await _create_transaction(
        client, token, account_id=account_id, category_id=category_id, amount="0.00"
    )
    negative = await _create_transaction(
        client, token, account_id=account_id, category_id=category_id, amount="-5.00"
    )

    for response in (zero, negative):
        assert response.status_code == 422
        assert response.json()["code"] == "VALIDATION_ERROR"
    assert (await _list_transactions(client, token))["total"] == 0


async def test_create_transaction_rejects_overlong_description(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Banco")
    category_id = await _category_id(client, token, "Alimentación")

    response = await _create_transaction(
        client,
        token,
        account_id=account_id,
        category_id=category_id,
        description="x" * 141,
    )

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"
    assert (await _list_transactions(client, token))["total"] == 0


# --- editing and deletion ----------------------------------------------------


async def _put_transaction(
    client: httpx.AsyncClient,
    token: str,
    transaction_id: str,
    *,
    account_id: str,
    category_id: str,
    movement_type: str,
    amount: str,
    transaction_date: str,
    description: str | None = None,
) -> httpx.Response:
    return await client.put(
        f"/api/transactions/{transaction_id}",
        headers=_auth(token),
        json={
            "type": movement_type,
            "amount": amount,
            "transaction_date": transaction_date,
            "account_id": account_id,
            "category_id": category_id,
            "description": description,
        },
    )


async def test_update_persists_every_field(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_a = await _create_account(client, token, name="Caja A", initial_balance="500.00")
    account_b = await _create_account(client, token, name="Caja B", initial_balance="1000.00")
    expense_category = await _category_id(client, token, "Alimentación")
    income_category = await _category_id(client, token, "Sueldo")
    created = await _create_transaction(
        client,
        token,
        account_id=account_a,
        category_id=expense_category,
        movement_type="expense",
        amount="200.00",
        transaction_date="2026-12-01",
        description="Original",
    )
    transaction_id = created.json()["id"]

    response = await _put_transaction(
        client,
        token,
        transaction_id,
        account_id=account_b,
        category_id=income_category,
        movement_type="income",
        amount="777.77",
        transaction_date="2026-11-20",
        description="Editado",
    )

    assert response.status_code == 200
    body = response.json()
    assert body["type"] == "income"
    assert body["amount"] == "777.77"
    assert body["transaction_date"] == "2026-11-20"
    assert body["description"] == "Editado"
    assert body["account"]["id"] == account_b
    assert body["category"]["id"] == income_category

    items = (await _list_transactions(client, token))["items"]
    assert [item["description"] for item in items] == ["Editado"]


async def test_update_rejects_type_mismatched_category_and_keeps_row(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja")
    expense_category = await _category_id(client, token, "Alimentación")
    income_category = await _category_id(client, token, "Sueldo")
    created = await _create_transaction(
        client,
        token,
        account_id=account_id,
        category_id=expense_category,
        movement_type="expense",
        amount="200.00",
        description="Se queda",
    )
    transaction_id = created.json()["id"]

    response = await _put_transaction(
        client,
        token,
        transaction_id,
        account_id=account_id,
        category_id=income_category,
        movement_type="expense",
        amount="300.00",
        transaction_date="2026-12-01",
        description="No pasa",
    )

    assert response.status_code == 422
    assert response.json()["code"] == "TRANSACTION_TYPE_MISMATCH"
    # The rejected update changed nothing.
    item = (await _list_transactions(client, token))["items"][0]
    assert item["description"] == "Se queda"
    assert item["amount"] == "200.00"
    assert item["category"]["id"] == expense_category


async def test_update_moves_account_and_revalidates_it(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_a = await _create_account(client, token, name="Caja A", initial_balance="500.00")
    account_b = await _create_account(client, token, name="Caja B", initial_balance="1000.00")
    expense_category = await _category_id(client, token, "Alimentación")
    created = await _create_transaction(
        client,
        token,
        account_id=account_a,
        category_id=expense_category,
        movement_type="expense",
        amount="200.00",
    )
    transaction_id = created.json()["id"]

    balances_before = {
        account["name"]: account["current_balance"]
        for account in await _list_accounts(client, token)
    }
    assert balances_before["Caja A"] == "300.00"

    # Moving it to an archived account is revalidated and rejected.
    await _set_inactive(client, token, account_b)
    rejected = await _put_transaction(
        client,
        token,
        transaction_id,
        account_id=account_b,
        category_id=expense_category,
        movement_type="expense",
        amount="200.00",
        transaction_date="2026-12-01",
    )
    assert rejected.status_code == 422
    assert rejected.json()["code"] == "TRANSACTION_ACCOUNT_INACTIVE"

    # Moving it to another active account moves its effect with it.
    account_c = await _create_account(client, token, name="Caja C", initial_balance="1000.00")
    moved = await _put_transaction(
        client,
        token,
        transaction_id,
        account_id=account_c,
        category_id=expense_category,
        movement_type="expense",
        amount="200.00",
        transaction_date="2026-12-01",
    )
    assert moved.status_code == 200

    balances_after = {
        account["name"]: account["current_balance"]
        for account in await _list_accounts(client, token)
    }
    assert balances_after["Caja A"] == "500.00"
    assert balances_after["Caja C"] == "800.00"


async def test_delete_transaction_returns_204_and_removes_row(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja", initial_balance="500.00")
    expense_category = await _category_id(client, token, "Alimentación")
    created = await _create_transaction(
        client,
        token,
        account_id=account_id,
        category_id=expense_category,
        movement_type="expense",
        amount="200.00",
        description="Borrable",
    )
    transaction_id = created.json()["id"]

    response = await client.delete(f"/api/transactions/{transaction_id}", headers=_auth(token))

    assert response.status_code == 204
    assert (await _list_transactions(client, token))["total"] == 0
    # The account's balance is as if the movement never existed.
    listing = await _list_accounts(client, token)
    balances = {account["name"]: account["current_balance"] for account in listing}
    assert balances["Caja"] == "500.00"


# --- demo guard on the new routes (BR-07) -----------------------------------


async def _demo_token(client: httpx.AsyncClient) -> str:
    response = await client.post("/api/auth/demo")
    assert response.status_code == 200
    return response.json()["access_token"]


async def test_demo_guard_blocks_transaction_writes(client: httpx.AsyncClient) -> None:
    token = await _demo_token(client)
    before = (await _list_transactions(client, token))["total"]
    fake_id = str(uuid.uuid4())

    responses = [
        await client.post(
            "/api/transactions",
            headers=_auth(token),
            json={
                "type": "expense",
                "amount": "10.00",
                "transaction_date": "2026-12-01",
                "account_id": fake_id,
                "category_id": fake_id,
            },
        ),
        await client.put(
            f"/api/transactions/{fake_id}",
            headers=_auth(token),
            json={
                "type": "expense",
                "amount": "10.00",
                "transaction_date": "2026-12-01",
                "account_id": fake_id,
                "category_id": fake_id,
            },
        ),
        await client.delete(f"/api/transactions/{fake_id}", headers=_auth(token)),
    ]

    for response in responses:
        assert response.status_code == 403
        assert response.json() == {
            "code": "DEMO_READ_ONLY",
            "message": "La cuenta demo es de solo lectura",
        }
    # No change was performed.
    assert (await _list_transactions(client, token))["total"] == before


async def test_demo_guard_serves_transaction_reads(client: httpx.AsyncClient) -> None:
    token = await _demo_token(client)

    response = await client.get("/api/transactions", headers=_auth(token))

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"items", "total", "page", "page_size"}
    assert body["page"] == 1


# --- filtered and paginated history (BR-17, US-08) --------------------------


async def _seed(
    client: httpx.AsyncClient,
    token: str,
    *,
    account_id: str,
    category_id: str,
    movement_type: str,
    amount: str = "10.00",
    transaction_date: str = "2026-12-01",
    description: str | None = None,
) -> None:
    response = await _create_transaction(
        client,
        token,
        account_id=account_id,
        category_id=category_id,
        movement_type=movement_type,
        amount=amount,
        transaction_date=transaction_date,
        description=description,
    )
    assert response.status_code == 201


async def test_list_orders_by_date_desc_then_created_at_desc(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja")
    income_id = await _category_id(client, token, "Sueldo")
    for description, day in (
        ("Primero", "2026-12-01"),
        ("Segundo", "2026-12-01"),
        ("Último", "2026-12-10"),
    ):
        await _seed(
            client,
            token,
            account_id=account_id,
            category_id=income_id,
            movement_type="income",
            transaction_date=day,
            description=description,
        )

    items = (await _list_transactions(client, token))["items"]

    # BR-17: date DESC, and the same-date pair by most recent creation first.
    assert [item["description"] for item in items] == ["Último", "Segundo", "Primero"]


async def test_list_filters_by_type(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja")
    await _seed(
        client,
        token,
        account_id=account_id,
        category_id=await _category_id(client, token, "Sueldo"),
        movement_type="income",
        description="Sueldo",
    )
    await _seed(
        client,
        token,
        account_id=account_id,
        category_id=await _category_id(client, token, "Alimentación"),
        movement_type="expense",
        description="Supermercado",
    )

    page = await _list_transactions(client, token, type="income")

    assert [item["description"] for item in page["items"]] == ["Sueldo"]
    assert page["total"] == 1


async def test_list_filters_by_month(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja")
    income_id = await _category_id(client, token, "Sueldo")
    for description, day in (
        ("Noviembre", "2026-11-15"),
        ("Principio de diciembre", "2026-12-01"),
        ("Final de diciembre", "2026-12-31"),
        ("Enero", "2027-01-01"),
    ):
        await _seed(
            client,
            token,
            account_id=account_id,
            category_id=income_id,
            movement_type="income",
            transaction_date=day,
            description=description,
        )

    page = await _list_transactions(client, token, month="2026-12")

    # The month window includes both edges of the calendar month.
    assert [item["description"] for item in page["items"]] == [
        "Final de diciembre",
        "Principio de diciembre",
    ]


async def test_list_filters_by_date_range(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja")
    income_id = await _category_id(client, token, "Sueldo")
    for description, day in (
        ("Antes", "2026-11-30"),
        ("Inicio", "2026-12-01"),
        ("Medio", "2026-12-05"),
        ("Fin", "2026-12-10"),
        ("Después", "2026-12-11"),
    ):
        await _seed(
            client,
            token,
            account_id=account_id,
            category_id=income_id,
            movement_type="income",
            transaction_date=day,
            description=description,
        )

    window = await _list_transactions(client, token, date_from="2026-12-01", date_to="2026-12-10")
    only_from = await _list_transactions(client, token, date_from="2026-12-05")
    only_to = await _list_transactions(client, token, date_to="2026-12-01")

    # The range is inclusive on both ends.
    assert [item["description"] for item in window["items"]] == ["Fin", "Medio", "Inicio"]
    assert [item["description"] for item in only_from["items"]] == ["Después", "Fin", "Medio"]
    assert [item["description"] for item in only_to["items"]] == ["Inicio", "Antes"]


async def test_list_filters_by_category(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja")
    food_id = await _category_id(client, token, "Alimentación")
    transport_id = await _category_id(client, token, "Transporte")
    await _seed(
        client, token, account_id=account_id, category_id=food_id,
        movement_type="expense", description="Supermercado",
    )
    await _seed(
        client, token, account_id=account_id, category_id=transport_id,
        movement_type="expense", description="Sube",
    )

    page = await _list_transactions(client, token, category_id=food_id)

    assert [item["description"] for item in page["items"]] == ["Supermercado"]


async def test_list_filters_by_account(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_a = await _create_account(client, token, name="Caja A")
    account_b = await _create_account(client, token, name="Caja B")
    income_id = await _category_id(client, token, "Sueldo")
    await _seed(
        client, token, account_id=account_a, category_id=income_id,
        movement_type="income", description="En A",
    )
    await _seed(
        client, token, account_id=account_b, category_id=income_id,
        movement_type="income", description="En B",
    )

    page = await _list_transactions(client, token, account_id=account_b)

    assert [item["description"] for item in page["items"]] == ["En B"]


async def test_list_combines_filters(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_a = await _create_account(client, token, name="Caja A")
    account_b = await _create_account(client, token, name="Caja B")
    food_id = await _category_id(client, token, "Alimentación")
    salary_id = await _category_id(client, token, "Sueldo")
    await _seed(
        client, token, account_id=account_a, category_id=food_id,
        movement_type="expense", description="El único",
    )
    await _seed(
        client, token, account_id=account_b, category_id=food_id,
        movement_type="expense", description="Cuenta distinta",
    )
    await _seed(
        client, token, account_id=account_a, category_id=salary_id,
        movement_type="income", description="Tipo distinto",
    )

    page = await _list_transactions(
        client, token, account_id=account_a, category_id=food_id, type="expense"
    )

    assert [item["description"] for item in page["items"]] == ["El único"]


async def test_list_search_is_case_insensitive(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja")
    food_id = await _category_id(client, token, "Alimentación")
    await _seed(
        client, token, account_id=account_id, category_id=food_id,
        movement_type="expense", description="Café de especialidad",
    )
    await _seed(
        client, token, account_id=account_id, category_id=food_id,
        movement_type="expense", description="Supermercado",
    )

    page = await _list_transactions(client, token, search="CAFÉ")

    assert [item["description"] for item in page["items"]] == ["Café de especialidad"]


async def test_list_pagination_returns_the_requested_window(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja")
    income_id = await _category_id(client, token, "Sueldo")
    for day in range(1, 26):
        await _seed(
            client,
            token,
            account_id=account_id,
            category_id=income_id,
            movement_type="income",
            transaction_date=f"2026-11-{day:02d}",
            description=f"Día {day}",
        )

    first = await _list_transactions(client, token, page=1, page_size=20)
    second = await _list_transactions(client, token, page=2, page_size=20)

    assert first["total"] == 25
    assert second["total"] == 25
    assert len(first["items"]) == 20
    # The second window holds the 5 oldest movements, still in BR-17 order.
    assert [item["description"] for item in second["items"]] == [
        "Día 5",
        "Día 4",
        "Día 3",
        "Día 2",
        "Día 1",
    ]


async def test_list_rejects_conflicting_date_params(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")

    month_with_from = await client.get(
        "/api/transactions",
        headers=_auth(token),
        params={"month": "2026-12", "date_from": "2026-12-01"},
    )
    month_with_to = await client.get(
        "/api/transactions",
        headers=_auth(token),
        params={"month": "2026-12", "date_to": "2026-12-31"},
    )
    reversed_range = await client.get(
        "/api/transactions",
        headers=_auth(token),
        params={"date_from": "2026-12-10", "date_to": "2026-12-01"},
    )

    for response in (month_with_from, month_with_to):
        assert response.status_code == 422
        assert response.json()["code"] == "DATE_FILTER_CONFLICT"
    assert reversed_range.status_code == 422
    assert reversed_range.json()["code"] == "DATE_RANGE_INVALID"


# --- demo history (modified demo-account spec) ------------------------------


async def test_demo_history_spans_at_least_four_months(client: httpx.AsyncClient) -> None:
    token = await _demo_token(client)

    page = await _list_transactions(client, token, page_size=100)
    months = {item["transaction_date"][:7] for item in page["items"]}

    # The seeder inserts the whole catalog (6.2) and it spans at least four
    # calendar months of history.
    assert page["total"] == len(DEMO_TRANSACTIONS)
    assert len(months) >= 4


async def test_demo_history_balances_are_movement_derived(client: httpx.AsyncClient) -> None:
    token = await _demo_token(client)
    accounts = await _list_accounts(client, token)
    page = await _list_transactions(client, token, page_size=100)

    effects: dict[str, Decimal] = {}
    for item in page["items"]:
        amount = Decimal(item["amount"])
        effect = amount if item["type"] == "income" else -amount
        effects[item["account"]["id"]] = effects.get(item["account"]["id"], Decimal("0")) + effect

    # The demo spec's coherence scenario: balance == initial + income - expense.
    assert accounts  # the demo ships at least three accounts
    for account in accounts:
        expected = Decimal(account["initial_balance"]) + effects.get(account["id"], Decimal("0"))
        assert Decimal(account["current_balance"]) == expected, account["name"]


async def test_demo_history_is_never_duplicated(client: httpx.AsyncClient) -> None:
    first = await _demo_token(client)
    before = (await _list_transactions(client, first))["total"]

    second = await _demo_token(client)
    me_first = await client.get("/api/auth/me", headers=_auth(first))
    me_second = await client.get("/api/auth/me", headers=_auth(second))

    assert me_second.json()["id"] == me_first.json()["id"]
    assert (await _list_transactions(client, second))["total"] == before


async def test_search_escapes_like_wildcards_and_ignores_blank_queries(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = await _create_account(client, token, name="Caja", initial_balance="500.00")
    expense_category = await _category_id(client, token, "Alimentación")

    await _create_transaction(
        client,
        token,
        account_id=account_id,
        category_id=expense_category,
        movement_type="expense",
        amount="100.00",
        description="Descuento 100% efectivo",
    )
    await _create_transaction(
        client,
        token,
        account_id=account_id,
        category_id=expense_category,
        movement_type="expense",
        amount="50.00",
        description="Café_cortado",
    )
    await _create_transaction(
        client,
        token,
        account_id=account_id,
        category_id=expense_category,
        movement_type="expense",
        amount="25.00",
        description="Supermercado",
    )

    percent_page = await _list_transactions(client, token, search="100%")
    underscore_page = await _list_transactions(client, token, search="_")
    blank_page = await _list_transactions(client, token, search="   ")

    assert [item["description"] for item in percent_page["items"]] == ["Descuento 100% efectivo"]
    assert [item["description"] for item in underscore_page["items"]] == ["Café_cortado"]
    assert blank_page["total"] == 3


async def test_list_transactions_rejects_out_of_range_month_years(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    for bad_month in ("0000-01", "9999-12"):
        response = await client.get(
            "/api/transactions", params={"month": bad_month}, headers=_auth(token)
        )
        assert response.status_code == 422
        assert response.json()["code"] == "VALIDATION_ERROR"


async def test_export_csv_respects_filters_ownership_and_sanitizes_formulas(
    client: httpx.AsyncClient,
) -> None:
    ana_token, _ = await _register(client, "ana@example.com")
    beto_token, _ = await _register(client, "beto@example.com")
    ana_account = await _create_account(client, ana_token, name="Caja")
    beto_account = await _create_account(client, beto_token, name="Caja Beto")
    ana_expense = await _category_id(client, ana_token, "Alimentación")
    beto_expense = await _category_id(client, beto_token, "Alimentación")

    await _create_transaction(
        client,
        ana_token,
        account_id=ana_account,
        category_id=ana_expense,
        movement_type="expense",
        amount="120.50",
        transaction_date="2026-12-10",
        description="=CMD('calc')",
    )
    await _create_transaction(
        client,
        ana_token,
        account_id=ana_account,
        category_id=ana_expense,
        movement_type="expense",
        amount="80.00",
        transaction_date="2026-11-10",
        description="Mes anterior",
    )
    await _create_transaction(
        client,
        beto_token,
        account_id=beto_account,
        category_id=beto_expense,
        movement_type="expense",
        amount="999.00",
        transaction_date="2026-12-10",
        description="Ajeno",
    )

    response = await client.get(
        "/api/transactions/export",
        params={"month": "2026-12"},
        headers=_auth(ana_token),
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert response.content.startswith(b"\xef\xbb\xbf")
    text_body = response.content.decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(text_body)))
    assert rows[0] == ["Fecha", "Tipo", "Categoría", "Cuenta", "Descripción", "Monto", "Moneda"]
    assert len(rows) == 2
    assert rows[1] == [
        "2026-12-10",
        "Gasto",
        "Alimentación",
        "Caja",
        "'=CMD('calc')",
        "120.50",
        "ARS",
    ]


async def test_demo_token_can_export_csv(client: httpx.AsyncClient) -> None:
    token = await _demo_token(client)

    response = await client.get("/api/transactions/export", headers=_auth(token))

    assert response.status_code == 200
    rows = list(csv.reader(io.StringIO(response.content.decode("utf-8-sig"))))
    assert len(rows) == len(DEMO_TRANSACTIONS) + 1


# --- transfers --------------------------------------------------------------


async def test_transfer_crud_balances_filters_and_csv_export(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    galicia = await _create_account(
        client, token, name="Galicia", initial_balance="1000.00"
    )
    mp = await _create_account(
        client, token, name="Mercado Pago", initial_balance="200.00"
    )

    created = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "350.00",
            "transaction_date": "2026-12-12",
            "account_id": galicia,
            "destination_account_id": mp,
            "description": "Fondeo billetera",
        },
    )
    assert created.status_code == 201
    tx = created.json()
    assert tx["type"] == "transfer"
    assert tx["category"] is None
    assert tx["account"]["id"] == galicia
    assert tx["destination_account"]["id"] == mp

    balances = {
        account["name"]: account["current_balance"]
        for account in await _list_accounts(client, token)
    }
    assert balances["Galicia"] == "650.00"
    assert balances["Mercado Pago"] == "550.00"

    # Filtering by either origin or destination returns the transfer.
    assert (await _list_transactions(client, token, account_id=galicia))["total"] == 1
    assert (await _list_transactions(client, token, account_id=mp))["total"] == 1
    assert (await _list_transactions(client, token, type="transfer"))["total"] == 1

    # CSV export includes Transferencia and origin -> destination.
    exported = await client.get("/api/transactions/export", headers=_auth(token))
    assert exported.status_code == 200
    rows = list(csv.reader(io.StringIO(exported.content.decode("utf-8-sig"))))
    assert rows[1] == [
        "2026-12-12",
        "Transferencia",
        "Transferencia",
        "Galicia → Mercado Pago",
        "Fondeo billetera",
        "350.00",
        "ARS",
    ]

    # Updating amount recalculates both accounts cleanly.
    updated = await client.put(
        f"/api/transactions/{tx['id']}",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "150.00",
            "transaction_date": "2026-12-12",
            "account_id": galicia,
            "destination_account_id": mp,
            "description": "Fondeo ajustado",
        },
    )
    assert updated.status_code == 200
    balances_after_update = {
        account["name"]: account["current_balance"]
        for account in await _list_accounts(client, token)
    }
    assert balances_after_update["Galicia"] == "850.00"
    assert balances_after_update["Mercado Pago"] == "350.00"

    # Deleting restores both balances.
    deleted = await client.delete(f"/api/transactions/{tx['id']}", headers=_auth(token))
    assert deleted.status_code == 204
    balances_after_delete = {
        account["name"]: account["current_balance"]
        for account in await _list_accounts(client, token)
    }
    assert balances_after_delete["Galicia"] == "1000.00"
    assert balances_after_delete["Mercado Pago"] == "200.00"


async def test_transfer_validation_and_destination_archiving(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    foreign_token, _ = await _register(client, "beto@example.com")
    origin = await _create_account(client, token, name="Origen", initial_balance="500.00")
    dest = await _create_account(client, token, name="Destino", initial_balance="0.00")
    foreign_acc = await _create_account(client, foreign_token, name="Ajena")
    category_id = await _category_id(client, token, "Alimentación")

    same = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "50.00",
            "transaction_date": "2026-12-10",
            "account_id": origin,
            "destination_account_id": origin,
        },
    )
    assert same.status_code == 422
    assert same.json()["code"] == "TRANSFER_SAME_ACCOUNT"

    missing_dest = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "50.00",
            "transaction_date": "2026-12-10",
            "account_id": origin,
        },
    )
    assert missing_dest.status_code == 422
    assert missing_dest.json()["code"] == "TRANSFER_DESTINATION_REQUIRED"

    with_category = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "50.00",
            "transaction_date": "2026-12-10",
            "account_id": origin,
            "destination_account_id": dest,
            "category_id": category_id,
        },
    )
    assert with_category.status_code == 422
    assert with_category.json()["code"] == "TRANSFER_CATEGORY_FORBIDDEN"

    foreign_dest = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "50.00",
            "transaction_date": "2026-12-10",
            "account_id": origin,
            "destination_account_id": foreign_acc,
        },
    )
    assert foreign_dest.status_code == 404
    assert foreign_dest.json()["code"] == "ACCOUNT_NOT_FOUND"

    # Valid transfer -> destination account must archive (200) instead of deleting.
    valid = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "100.00",
            "transaction_date": "2026-12-10",
            "account_id": origin,
            "destination_account_id": dest,
        },
    )
    assert valid.status_code == 201

    archived = await client.delete(f"/api/accounts/{dest}", headers=_auth(token))
    assert archived.status_code == 200
    assert archived.json()["is_active"] is False

    # Transfers into an archived account are rejected.
    rejected_archived = await client.post(
        "/api/transactions",
        headers=_auth(token),
        json={
            "type": "transfer",
            "amount": "20.00",
            "transaction_date": "2026-12-11",
            "account_id": origin,
            "destination_account_id": dest,
        },
    )
    assert rejected_archived.status_code == 422
    assert rejected_archived.json()["code"] == "TRANSACTION_ACCOUNT_INACTIVE"
