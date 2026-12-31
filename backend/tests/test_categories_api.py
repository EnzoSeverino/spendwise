"""Live-DB integration tests for the categories API (spec: categories).

Requires the Compose PostgreSQL (`docker compose up -d`); shared fixtures live
in ``tests/conftest.py``.
"""

import uuid

import httpx
from sqlalchemy import text

from app.infrastructure.db.session import engine


async def _register(client: httpx.AsyncClient, email: str) -> str:
    response = await client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "password123"},
    )
    assert response.status_code == 201
    return response.json()["access_token"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def _create(
    client: httpx.AsyncClient,
    token: str,
    name: str = "Mascotas",
    type: str = "expense",
    color: str = "#D97706",
    icon_key: str = "paw_print",
) -> httpx.Response:
    return await client.post(
        "/api/categories",
        headers=_auth(token),
        json={"name": name, "type": type, "color": color, "icon_key": icon_key},
    )


async def _list(client: httpx.AsyncClient, token: str) -> list[dict]:
    response = await client.get("/api/categories", headers=_auth(token))
    assert response.status_code == 200
    return response.json()


async def _set_inactive(client: httpx.AsyncClient, token: str, category_id: str) -> None:
    """Produce the archived state via direct SQL: no history exists before changes 04/06."""
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    async with engine.begin() as conn:
        await conn.execute(
            text("UPDATE categories SET is_active = false WHERE id = :id AND user_id = :u"),
            {"id": category_id, "u": owner_id},
        )


# --- ownership (BR-04/05) ---------------------------------------------------


async def test_foreign_category_id_is_rejected(client: httpx.AsyncClient) -> None:
    token_a = await _register(client, "ana@example.com")
    token_b = await _register(client, "beto@example.com")
    foreign_id = (await _create(client, token_b, name="Del otro")).json()["id"]

    put_response = await client.put(
        f"/api/categories/{foreign_id}",
        headers=_auth(token_a),
        json={"name": "Robada", "color": "#4648D4", "icon_key": "utensils"},
    )
    delete_response = await client.delete(
        f"/api/categories/{foreign_id}", headers=_auth(token_a)
    )

    for response in (put_response, delete_response):
        assert response.status_code == 404
        assert response.json() == {
            "code": "CATEGORY_NOT_FOUND",
            "message": "La categoría no existe",
        }

    assert "Del otro" in {category["name"] for category in await _list(client, token_b)}


# --- creation (BR-12) -------------------------------------------------------


async def test_create_returns_201(client: httpx.AsyncClient) -> None:
    token = await _register(client, "ana@example.com")

    response = await _create(client, token, name="Mascotas", type="income", color="#006C49")

    assert response.status_code == 201
    body = response.json()
    assert body == {
        "id": body["id"],
        "name": "Mascotas",
        "type": "income",
        "color": "#006C49",
        "icon_key": "paw_print",
        "is_active": True,
    }


async def test_create_rejects_invalid_type_or_icon(client: httpx.AsyncClient) -> None:
    token = await _register(client, "ana@example.com")

    bad_type = await _create(client, token, type="savings")
    bad_icon = await _create(client, token, icon_key="not_in_catalog")

    for response in (bad_type, bad_icon):
        assert response.status_code == 422
        assert response.json()["code"] == "VALIDATION_ERROR"


# --- name uniqueness per type (BR-15) ---------------------------------------


async def test_duplicate_name_within_type_is_rejected_case_insensitively(
    client: httpx.AsyncClient,
) -> None:
    token = await _register(client, "ana@example.com")

    seeded = await _create(client, token, name="salud", type="expense")
    created = await _create(client, token, name="Mascotas", type="expense")
    duplicate = await _create(client, token, name="mAsCoTaS", type="expense")

    assert created.status_code == 201
    for response in (seeded, duplicate):
        assert response.status_code == 409
        assert response.json() == {
            "code": "CATEGORY_NAME_TAKEN",
            "message": "Ya existe una categoría activa con ese nombre para ese tipo",
        }


async def test_the_same_name_is_allowed_across_types(client: httpx.AsyncClient) -> None:
    token = await _register(client, "ana@example.com")
    assert (await _create(client, token, name="Extra", type="expense")).status_code == 201

    response = await _create(client, token, name="extra", type="income")

    assert response.status_code == 201


# --- editing (type fixed) ---------------------------------------------------


async def test_update_persists_but_type_change_is_rejected(
    client: httpx.AsyncClient,
) -> None:
    token = await _register(client, "ana@example.com")
    category_id = (await _create(client, token, name="Mascotas")).json()["id"]

    updated = await client.put(
        f"/api/categories/{category_id}",
        headers=_auth(token),
        json={"name": "Mis gatitos", "color": "#BA1A1A", "icon_key": "gift"},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Mis gatitos"
    assert updated.json()["color"] == "#BA1A1A"
    assert updated.json()["icon_key"] == "gift"

    type_change = await client.put(
        f"/api/categories/{category_id}",
        headers=_auth(token),
        json={"name": "Mis gatitos", "type": "income", "color": "#BA1A1A", "icon_key": "gift"},
    )
    assert type_change.status_code == 422
    assert type_change.json()["code"] == "VALIDATION_ERROR"

    # The category is unchanged after the rejected update.
    still_there = await _list(client, token)
    assert any(
        category["name"] == "Mis gatitos" and category["type"] == "expense"
        for category in still_there
    )


async def test_rename_to_a_taken_name_is_rejected(client: httpx.AsyncClient) -> None:
    token = await _register(client, "ana@example.com")
    category_id = (await _create(client, token, name="Uno")).json()["id"]
    await _create(client, token, name="Dos")

    response = await client.put(
        f"/api/categories/{category_id}",
        headers=_auth(token),
        json={"name": "dos", "color": "#D97706", "icon_key": "paw_print"},
    )

    assert response.status_code == 409
    assert response.json()["code"] == "CATEGORY_NAME_TAKEN"


# --- deleting (BR-14) -------------------------------------------------------


async def test_delete_unused_category_removes_it(client: httpx.AsyncClient) -> None:
    token = await _register(client, "ana@example.com")
    category_id = (await _create(client, token, name="Borrable")).json()["id"]

    response = await client.delete(f"/api/categories/{category_id}", headers=_auth(token))

    assert response.status_code == 204
    assert "Borrable" not in {category["name"] for category in await _list(client, token)}


async def test_delete_category_with_only_a_budget_archives_it(client: httpx.AsyncClient) -> None:
    token = await _register(client, "ana@example.com")
    category_id = (await _create(client, token, name="Con presupuesto")).json()["id"]
    me = await client.get("/api/auth/me", headers=_auth(token))
    owner_id = me.json()["id"]
    async with engine.begin() as conn:
        budget_id = (
            await conn.execute(
                text(
                    "INSERT INTO budgets (user_id, category_id, year, month, limit_amount) "
                    "VALUES (:u, :c, 2026, 12, 100.00) RETURNING id"
                ),
                {"u": uuid.UUID(owner_id), "c": uuid.UUID(category_id)},
            )
        ).scalar_one()

    response = await client.delete(f"/api/categories/{category_id}", headers=_auth(token))

    # BR-14: a category holding a budget is archived instead of deleted.
    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Con presupuesto"
    assert body["is_active"] is False

    # The budget stays intact.
    async with engine.connect() as conn:
        surviving = (
            await conn.execute(
                text("SELECT count(*) FROM budgets WHERE id = :id"), {"id": budget_id}
            )
        ).scalar_one()
    assert surviving == 1


async def test_archived_categories_are_excluded_from_the_listing(
    client: httpx.AsyncClient,
) -> None:
    token = await _register(client, "ana@example.com")
    archived_id = (await _create(client, token, name="Guardada")).json()["id"]
    await _create(client, token, name="Visible")
    await _set_inactive(client, token, archived_id)

    names = {category["name"] for category in await _list(client, token)}

    assert "Guardada" not in names
    assert "Visible" in names
    # The 11 seeded defaults stay listed.
    assert len(names) == 12


async def test_update_archived_category_returns_404(client: httpx.AsyncClient) -> None:
    token = await _register(client, "ana@example.com")
    archived_id = (await _create(client, token, name="Archivada")).json()["id"]
    await _set_inactive(client, token, archived_id)

    response = await client.put(
        f"/api/categories/{archived_id}",
        headers=_auth(token),
        json={"name": "Archivada", "color": "#D97706", "icon_key": "paw_print"},
    )

    assert response.status_code == 404
    assert response.json()["code"] == "CATEGORY_NOT_FOUND"


async def test_create_category_rejects_blank_whitespace_name(
    client: httpx.AsyncClient,
) -> None:
    token = await _register(client, "ana@example.com")

    response = await _create(client, token, name="   ")

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"
