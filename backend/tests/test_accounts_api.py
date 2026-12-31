"""Live-DB integration tests for the accounts API (spec: accounts).

Requires the Compose PostgreSQL (`docker compose up -d`); shared fixtures live
in ``tests/conftest.py``.
"""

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


async def _create(
    client: httpx.AsyncClient,
    token: str,
    name: str = "Billetera",
    type: str = "wallet",
    icon_key: str = "generic_wallet",
    initial_balance: str = "0.00",
) -> httpx.Response:
    return await client.post(
        "/api/accounts",
        headers=_auth(token),
        json={
            "name": name,
            "type": type,
            "icon_key": icon_key,
            "initial_balance": initial_balance,
        },
    )


async def _list(client: httpx.AsyncClient, token: str) -> list[dict]:
    response = await client.get("/api/accounts", headers=_auth(token))
    assert response.status_code == 200
    return response.json()


async def _set_inactive(client: httpx.AsyncClient, token: str, account_id: str) -> None:
    """Produce the archived state via direct SQL: no history exists before change 04."""
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    async with engine.begin() as conn:
        await conn.execute(
            text("UPDATE accounts SET is_active = false WHERE id = :id AND user_id = :u"),
            {"id": account_id, "u": owner_id},
        )


# --- ownership (BR-04/05) ---------------------------------------------------


async def test_listing_returns_only_own_accounts(client: httpx.AsyncClient) -> None:
    token_a, _ = await _register(client, "ana@example.com")
    token_b, _ = await _register(client, "beto@example.com")
    await _create(client, token_a, name="Caja A")
    await _create(client, token_b, name="Caja B")

    names_a = {account["name"] for account in await _list(client, token_a)}
    names_b = {account["name"] for account in await _list(client, token_b)}

    assert names_a == {"Efectivo", "Caja A"}
    assert names_b == {"Efectivo", "Caja B"}


async def test_foreign_account_id_is_rejected(client: httpx.AsyncClient) -> None:
    token_a, _ = await _register(client, "ana@example.com")
    token_b, _ = await _register(client, "beto@example.com")
    foreign_id = (await _create(client, token_b, name="Del otro")).json()["id"]

    put_response = await client.put(
        f"/api/accounts/{foreign_id}",
        headers=_auth(token_a),
        json={"name": "Robada", "type": "cash", "icon_key": "cash", "initial_balance": "0.00"},
    )
    delete_response = await client.delete(f"/api/accounts/{foreign_id}", headers=_auth(token_a))

    for response in (put_response, delete_response):
        assert response.status_code == 404
        assert response.json() == {
            "code": "ACCOUNT_NOT_FOUND",
            "message": "La cuenta no existe",
        }

    assert "Del otro" in {account["name"] for account in await _list(client, token_b)}


# --- creation ---------------------------------------------------------------


async def test_create_returns_201_with_computed_balance(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")

    response = await _create(
        client,
        token,
        name="Banco",
        type="bank",
        icon_key="galicia",
        initial_balance="14950.50",
    )

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Banco"
    assert body["type"] == "bank"
    assert body["icon_key"] == "galicia"
    assert body["initial_balance"] == "14950.50"
    # Without movements the current balance equals the initial balance.
    assert body["current_balance"] == "14950.50"
    assert body["currency"] == "ARS"
    assert body["is_active"] is True


async def test_create_rejects_unknown_type_or_icon_key(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")

    bad_type = await _create(client, token, type="crypto")
    bad_icon = await _create(client, token, icon_key="not_in_catalog")

    for response in (bad_type, bad_icon):
        assert response.status_code == 422
        assert response.json()["code"] == "VALIDATION_ERROR"
    assert {account["name"] for account in await _list(client, token)} == {"Efectivo"}


# --- name uniqueness (BR-11) ------------------------------------------------


async def test_duplicate_active_name_is_rejected_case_insensitively(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    created = await _create(client, token, name="Billetera")
    assert created.status_code == 201

    duplicate = await _create(client, token, name="bIlLeTeRa")
    seeded = await _create(client, token, name="efectivo")

    for response in (duplicate, seeded):
        assert response.status_code == 409
        assert response.json() == {
            "code": "ACCOUNT_NAME_TAKEN",
            "message": "Ya existe una cuenta activa con ese nombre",
        }
    assert len(await _list(client, token)) == 2


async def test_archived_account_frees_its_name(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    archived_id = (await _create(client, token, name="Vieja")).json()["id"]
    await _set_inactive(client, token, archived_id)

    response = await _create(client, token, name="vieja")

    assert response.status_code == 201


# --- updating ---------------------------------------------------------------


async def test_update_persists_and_rename_to_taken_is_rejected(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = (await _create(client, token, name="Uno", initial_balance="100.00")).json()["id"]
    await _create(client, token, name="Dos", type="cash", icon_key="cash")

    taken = await client.put(
        f"/api/accounts/{account_id}",
        headers=_auth(token),
        json={"name": "dos", "type": "cash", "icon_key": "cash", "initial_balance": "0.00"},
    )
    assert taken.status_code == 409
    assert taken.json()["code"] == "ACCOUNT_NAME_TAKEN"

    updated = await client.put(
        f"/api/accounts/{account_id}",
        headers=_auth(token),
        json={"name": "Uno", "type": "bank", "icon_key": "bbva", "initial_balance": "250.75"},
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["type"] == "bank"
    assert body["icon_key"] == "bbva"
    assert body["initial_balance"] == "250.75"
    # Editing the initial balance recalculates the current one.
    assert body["current_balance"] == "250.75"

    # The rejected rename changed nothing.
    assert {account["name"] for account in await _list(client, token)} == {
        "Efectivo",
        "Uno",
        "Dos",
    }


# --- deleting (BR-10) -------------------------------------------------------


async def test_delete_unused_account_removes_it(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    account_id = (await _create(client, token, name="Borrable")).json()["id"]

    response = await client.delete(f"/api/accounts/{account_id}", headers=_auth(token))

    assert response.status_code == 204
    assert "Borrable" not in {account["name"] for account in await _list(client, token)}


async def test_archived_accounts_are_excluded_from_the_listing(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")
    archived_id = (await _create(client, token, name="Guardada")).json()["id"]
    await _create(client, token, name="Visible", type="cash", icon_key="cash")
    await _set_inactive(client, token, archived_id)

    names = {account["name"] for account in await _list(client, token)}

    assert names == {"Efectivo", "Visible"}


async def test_update_archived_account_returns_404(client: httpx.AsyncClient) -> None:
    token, _ = await _register(client, "ana@example.com")
    archived_id = (await _create(client, token, name="Archivada")).json()["id"]
    await _set_inactive(client, token, archived_id)

    response = await client.put(
        f"/api/accounts/{archived_id}",
        headers=_auth(token),
        json={
            "name": "Archivada",
            "type": "wallet",
            "icon_key": "generic_wallet",
            "initial_balance": "9999.00",
        },
    )

    assert response.status_code == 404
    assert response.json()["code"] == "ACCOUNT_NOT_FOUND"


async def test_create_account_rejects_blank_whitespace_name(
    client: httpx.AsyncClient,
) -> None:
    token, _ = await _register(client, "ana@example.com")

    response = await _create(client, token, name="   ")

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"
