"""Live-DB integration tests for the auth API.

Requires the Compose PostgreSQL (`docker compose up -d`); the shared migration,
truncate, and client fixtures live in ``tests/conftest.py``.
"""

from decimal import Decimal

import httpx
from sqlalchemy import text

from app.application.demo_seed import DEMO_EMAIL, DEMO_FULL_NAME
from app.infrastructure.db.session import engine


async def register_user(
    client: httpx.AsyncClient,
    email: str = "ana@example.com",
    password: str = "password123",
    full_name: str = "Ana Diaz",
) -> httpx.Response:
    return await client.post(
        "/api/auth/register",
        json={"full_name": full_name, "email": email, "password": password},
    )


# --- register ---------------------------------------------------------------


async def test_register_returns_201_profile_and_token(client: httpx.AsyncClient) -> None:
    response = await register_user(client)

    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and body["access_token"]
    assert body["user"]["full_name"] == "Ana Diaz"
    assert body["user"]["email"] == "ana@example.com"
    assert body["user"]["is_demo"] is False
    assert body["user"]["id"]


async def test_register_lowercases_email(client: httpx.AsyncClient) -> None:
    response = await register_user(client, email="Ana.Diaz@Example.COM")

    assert response.status_code == 201
    assert response.json()["user"]["email"] == "ana.diaz@example.com"


async def test_register_duplicate_email_returns_409(client: httpx.AsyncClient) -> None:
    first = await register_user(client)
    assert first.status_code == 201

    # Same email, different casing: still a duplicate.
    duplicate = await register_user(client, email="ANA@example.com")

    assert duplicate.status_code == 409
    assert duplicate.json() == {
        "code": "EMAIL_ALREADY_REGISTERED",
        "message": "Ese email ya está registrado",
    }


async def test_register_malformed_email_returns_422(client: httpx.AsyncClient) -> None:
    response = await register_user(client, email="not-an-email")

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


async def test_register_short_password_returns_422(client: httpx.AsyncClient) -> None:
    response = await register_user(client, email="short@example.com", password="1234567")

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


async def test_register_rejects_blank_full_name_and_overlong_password(
    client: httpx.AsyncClient,
) -> None:
    blank_name = await register_user(client, email="blank@example.com", full_name="   ")
    long_pw = await register_user(client, email="longpw@example.com", password="a" * 73)

    assert blank_name.status_code == 422
    assert blank_name.json()["code"] == "VALIDATION_ERROR"
    assert long_pw.status_code == 422
    assert long_pw.json()["code"] == "VALIDATION_ERROR"


async def test_register_reserves_demo_email(client: httpx.AsyncClient) -> None:
    squatter = await register_user(client, email=DEMO_EMAIL)

    assert squatter.status_code == 409
    assert squatter.json()["code"] == "EMAIL_ALREADY_REGISTERED"

    # Demo endpoint still creates and returns the real demo user afterward.
    demo = await client.post("/api/auth/demo")
    assert demo.status_code == 200
    assert demo.json()["user"]["is_demo"] is True


# --- login ------------------------------------------------------------------


async def test_login_returns_200_profile_and_token(client: httpx.AsyncClient) -> None:
    registered = await register_user(client)
    assert registered.status_code == 201

    response = await client.post(
        "/api/auth/login",
        json={"email": "ana@example.com", "password": "password123"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["id"] == registered.json()["user"]["id"]


async def test_login_wrong_password_and_unknown_email_share_the_same_error(
    client: httpx.AsyncClient,
) -> None:
    registered = await register_user(client)
    assert registered.status_code == 201

    wrong_password = await client.post(
        "/api/auth/login",
        json={"email": "ana@example.com", "password": "wrong-password"},
    )
    unknown_email = await client.post(
        "/api/auth/login",
        json={"email": "ghost@example.com", "password": "password123"},
    )

    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401
    # Identical shape: never reveals whether the email exists (US-04).
    assert wrong_password.json() == unknown_email.json()
    assert wrong_password.json() == {
        "code": "INVALID_CREDENTIALS",
        "message": "Email o contraseña incorrectos",
    }


# --- demo -------------------------------------------------------------------


async def test_demo_creates_the_account_once_and_is_idempotent(
    client: httpx.AsyncClient,
) -> None:
    first = await client.post("/api/auth/demo")
    second = await client.post("/api/auth/demo")

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["user"]["is_demo"] is True
    assert second.json()["user"]["id"] == first.json()["user"]["id"]

    async with engine.connect() as conn:
        count = (
            await conn.execute(text("SELECT count(*) FROM users WHERE is_demo = true"))
        ).scalar_one()
    assert count == 1


async def test_demo_account_never_authenticates_via_login(client: httpx.AsyncClient) -> None:
    created = await client.post("/api/auth/demo")
    assert created.status_code == 200

    for password in ("password123", "Cuenta Demo", ""):
        response = await client.post(
            "/api/auth/login",
            json={"email": DEMO_EMAIL, "password": password},
        )
        assert response.status_code == 401
        assert response.json()["code"] == "INVALID_CREDENTIALS"


async def test_demo_profile_uses_the_demo_identity(client: httpx.AsyncClient) -> None:
    response = await client.post("/api/auth/demo")

    user = response.json()["user"]
    assert user["email"] == DEMO_EMAIL
    assert user["full_name"] == DEMO_FULL_NAME
    assert user["is_demo"] is True


# --- me ---------------------------------------------------------------------


async def test_me_returns_the_authenticated_profile(client: httpx.AsyncClient) -> None:
    token = (await client.post("/api/auth/demo")).json()["access_token"]

    response = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    body = response.json()
    assert body["email"] == DEMO_EMAIL
    assert body["is_demo"] is True


async def test_me_is_401_anonymous_and_for_garbage_tokens(client: httpx.AsyncClient) -> None:
    anonymous = await client.get("/api/auth/me")
    garbage = await client.get("/api/auth/me", headers={"Authorization": "Bearer not.a.token"})

    assert anonymous.status_code == 401
    assert garbage.status_code == 401
    assert anonymous.json() == garbage.json() == {
        "code": "UNAUTHORIZED",
        "message": "No autorizado",
    }


# --- starter data seed (BR-13 / US-02) --------------------------------------


async def test_register_seeds_the_default_categories_and_starter_account(
    client: httpx.AsyncClient,
) -> None:
    response = await register_user(client)
    assert response.status_code == 201
    user_id = response.json()["user"]["id"]

    async with engine.connect() as conn:
        by_type = dict(
            (
                await conn.execute(
                    text("SELECT type, count(*) FROM categories WHERE user_id = :u GROUP BY type"),
                    {"u": user_id},
                )
            ).all()
        )
        active = (
            await conn.execute(
                text("SELECT count(*) FROM categories WHERE user_id = :u AND is_active"),
                {"u": user_id},
            )
        ).scalar_one()
        accounts = (
            await conn.execute(
                text(
                    "SELECT name, type, icon_key, initial_balance, currency "
                    "FROM accounts WHERE user_id = :u"
                ),
                {"u": user_id},
            )
        ).all()
        foreign = (
            await conn.execute(
                text("SELECT count(*) FROM categories WHERE user_id <> :u"),
                {"u": user_id},
            )
        ).scalar_one()

    assert by_type == {"expense": 8, "income": 3}
    assert active == 11
    assert foreign == 0
    assert [(n, t, i, b, c) for n, t, i, b, c in accounts] == [
        ("Efectivo", "cash", "cash", Decimal("0.00"), "ARS"),
    ]


async def test_demo_seeds_the_representative_accounts_and_stays_idempotent(
    client: httpx.AsyncClient,
) -> None:
    first = await client.post("/api/auth/demo")
    assert first.status_code == 200
    user_id = first.json()["user"]["id"]

    async def counts() -> tuple[list[tuple], int, int]:
        async with engine.connect() as conn:
            accounts = (
                await conn.execute(
                    text(
                        "SELECT name, type, icon_key, initial_balance "
                        "FROM accounts WHERE user_id = :u ORDER BY name"
                    ),
                    {"u": user_id},
                )
            ).all()
            categories = (
                await conn.execute(
                    text("SELECT count(*) FROM categories WHERE user_id = :u"),
                    {"u": user_id},
                )
            ).scalar_one()
            budgets = (
                await conn.execute(
                    text("SELECT count(*) FROM budgets WHERE user_id = :u"),
                    {"u": user_id},
                )
            ).scalar_one()
        return accounts, categories, budgets

    accounts, categories, budgets = await counts()
    assert [(n, t, i, b) for n, t, i, b in accounts] == [
        ("Ahorro USD", "bank", "brubank", Decimal("1250.00")),
        ("Banco Galicia", "bank", "galicia", Decimal("1075300.00")),
        ("Efectivo", "cash", "cash", Decimal("85000.00")),
        ("Mercado Pago", "wallet", "mercado_pago", Decimal("412500.00")),
    ]
    assert categories == 11
    # US-02: the current-month budgets covering the three alert states.
    assert budgets == 3

    second = await client.post("/api/auth/demo")
    assert second.status_code == 200
    assert second.json()["user"]["id"] == user_id

    accounts, categories, budgets = await counts()
    assert len(accounts) == 4
    assert categories == 11
    assert budgets == 3


async def test_default_sets_are_independent_per_user(client: httpx.AsyncClient) -> None:
    ana = (await register_user(client, email="ana@example.com")).json()["user"]["id"]
    beto = (await register_user(client, email="beto@example.com")).json()["user"]["id"]

    async with engine.begin() as conn:
        await conn.execute(
            text("UPDATE categories SET name = 'Renombrada' WHERE user_id = :u AND name = 'Salud'"),
            {"u": ana},
        )

    async with engine.connect() as conn:
        ana_names = (
            await conn.execute(
                text("SELECT name FROM categories WHERE user_id = :u ORDER BY name"),
                {"u": ana},
            )
        ).scalars().all()
        beto_names = (
            await conn.execute(
                text("SELECT name FROM categories WHERE user_id = :u ORDER BY name"),
                {"u": beto},
            )
        ).scalars().all()
        ana_accounts = (
            await conn.execute(
                text("SELECT name FROM accounts WHERE user_id = :u"),
                {"u": ana},
            )
        ).scalars().all()
        beto_accounts = (
            await conn.execute(
                text("SELECT name FROM accounts WHERE user_id = :u"),
                {"u": beto},
            )
        ).scalars().all()

    assert len(ana_names) == len(beto_names) == 11
    assert "Renombrada" in ana_names and "Salud" not in ana_names
    assert "Salud" in beto_names and "Renombrada" not in beto_names
    assert ana_accounts == beto_accounts == ["Efectivo"]


# --- user profile & password (v2) -------------------------------------------


async def test_update_profile_changes_name_email_and_avatar(client: httpx.AsyncClient) -> None:
    ana = (await register_user(client, email="ana@example.com")).json()
    await register_user(client, email="beto@example.com")
    token = ana["access_token"]
    avatar = "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA="

    updated = await client.patch(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "full_name": "Ana María",
            "email": "Ana.Nueva@Example.com",
            "avatar_url": avatar,
        },
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["user"]["full_name"] == "Ana María"
    assert body["user"]["email"] == "ana.nueva@example.com"
    assert body["user"]["avatar_url"] == avatar
    assert body["access_token"]

    # Rejects colliding email, demo email, and SVG data URIs.
    collision = await client.patch(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
        json={"full_name": "Ana", "email": "beto@example.com", "avatar_url": None},
    )
    assert collision.status_code == 409

    demo_email = await client.patch(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
        json={"full_name": "Ana", "email": DEMO_EMAIL, "avatar_url": None},
    )
    assert demo_email.status_code == 409

    bad_avatar = await client.patch(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
        json={
            "full_name": "Ana",
            "email": "ana.nueva@example.com",
            "avatar_url": "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
        },
    )
    assert bad_avatar.status_code == 422
    assert bad_avatar.json()["code"] == "VALIDATION_ERROR"


async def test_change_password_verifies_current_and_updates_login(
    client: httpx.AsyncClient,
) -> None:
    token = (await register_user(client, email="ana@example.com")).json()["access_token"]

    wrong = await client.put(
        "/api/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={"current_password": "wrong-password", "new_password": "new-password-123"},
    )
    assert wrong.status_code == 422
    assert wrong.json()["code"] == "INVALID_CURRENT_PASSWORD"

    ok = await client.put(
        "/api/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={"current_password": "password123", "new_password": "new-password-123"},
    )
    assert ok.status_code == 204

    old_login = await client.post(
        "/api/auth/login",
        json={"email": "ana@example.com", "password": "password123"},
    )
    new_login = await client.post(
        "/api/auth/login",
        json={"email": "ana@example.com", "password": "new-password-123"},
    )
    assert old_login.status_code == 401
    assert new_login.status_code == 200


async def test_demo_cannot_modify_profile_or_password(client: httpx.AsyncClient) -> None:
    token = (await client.post("/api/auth/demo")).json()["access_token"]

    patch_res = await client.patch(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"full_name": "Hack", "email": "hack@example.com", "avatar_url": None},
    )
    pw_res = await client.put(
        "/api/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={"current_password": "password123", "new_password": "password456"},
    )

    assert patch_res.status_code == 403
    assert patch_res.json()["code"] == "DEMO_READ_ONLY"
    assert pw_res.status_code == 403
    assert pw_res.json()["code"] == "DEMO_READ_ONLY"
