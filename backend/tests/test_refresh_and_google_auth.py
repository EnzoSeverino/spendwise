"""Live-DB integration tests for HttpOnly refresh token rotation and Google OAuth."""

import httpx
import pytest

from app.core.config import settings
from app.infrastructure.external import google_oauth as google_oauth_service
from app.presentation.cookies import REFRESH_COOKIE_NAME


async def test_refresh_token_rotation_reuse_detection_and_logout(
    client: httpx.AsyncClient,
) -> None:
    reg = await client.post(
        "/api/auth/register",
        json={
            "full_name": "Refresh User",
            "email": "refresh@example.com",
            "password": "password123",
        },
    )
    assert reg.status_code == 201
    initial_refresh = client.cookies.get(REFRESH_COOKIE_NAME)
    assert initial_refresh is not None

    refreshed = await client.post("/api/auth/refresh")
    assert refreshed.status_code == 200
    rotated_refresh = client.cookies.get(REFRESH_COOKIE_NAME)
    assert rotated_refresh is not None
    assert rotated_refresh != initial_refresh
    assert refreshed.json()["user"]["email"] == "refresh@example.com"

    # Replaying an already-rotated token triggers reuse detection (401 + revokes user's tokens).
    client.cookies.set(REFRESH_COOKIE_NAME, initial_refresh)
    replay = await client.post("/api/auth/refresh")
    assert replay.status_code == 401
    assert replay.json()["code"] == "UNAUTHORIZED"

    # The previously valid rotated token is now also revoked because reuse was detected.
    client.cookies.set(REFRESH_COOKIE_NAME, rotated_refresh)
    after_reuse = await client.post("/api/auth/refresh")
    assert after_reuse.status_code == 401


async def test_logout_and_password_change_revoke_prior_refresh_tokens(
    client: httpx.AsyncClient,
) -> None:
    login1 = await client.post(
        "/api/auth/register",
        json={
            "full_name": "Session Owner",
            "email": "sessions@example.com",
            "password": "password123",
        },
    )
    token = login1.json()["access_token"]
    cookie_session_1 = client.cookies.get(REFRESH_COOKIE_NAME)
    assert cookie_session_1 is not None

    # Password change revokes old sessions and rotates a fresh cookie for the acting session.
    pw = await client.put(
        "/api/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={"current_password": "password123", "new_password": "newpassword123"},
    )
    assert pw.status_code == 204
    cookie_session_2 = client.cookies.get(REFRESH_COOKIE_NAME)
    assert cookie_session_2 is not None and cookie_session_2 != cookie_session_1

    client.cookies.set(REFRESH_COOKIE_NAME, cookie_session_1)
    old_session = await client.post("/api/auth/refresh")
    assert old_session.status_code == 401

    client.cookies.set(REFRESH_COOKIE_NAME, cookie_session_2)
    logout_res = await client.post("/api/auth/logout")
    assert logout_res.status_code == 204

    client.cookies.set(REFRESH_COOKIE_NAME, cookie_session_2)
    after_logout = await client.post("/api/auth/refresh")
    assert after_logout.status_code == 401


async def test_google_oauth_creates_links_and_validates_tokens(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "google_client_id", None)
    unconfigured = await client.post(
        "/api/auth/google", json={"credential": "dummy.google.credential"}
    )
    assert unconfigured.status_code == 503
    assert unconfigured.json()["code"] == "GOOGLE_AUTH_NOT_CONFIGURED"

    monkeypatch.setattr(settings, "google_client_id", "test-google-client-id")

    monkeypatch.setattr(
        google_oauth_service,
        "_verify_google_id_token_sync",
        lambda _cred: {
            "aud": "wrong-client-id",
            "iss": "https://accounts.google.com",
            "email_verified": "true",
            "sub": "google-sub-1",
            "email": "guser@example.com",
        },
    )
    bad_aud = await client.post(
        "/api/auth/google", json={"credential": "dummy.google.credential"}
    )
    assert bad_aud.status_code == 401
    assert bad_aud.json()["code"] == "GOOGLE_TOKEN_INVALID"

    monkeypatch.setattr(
        google_oauth_service,
        "_verify_google_id_token_sync",
        lambda _cred: {
            "aud": "test-google-client-id",
            "iss": "https://accounts.google.com",
            "email_verified": "true",
            "sub": "google-sub-42",
            "email": "GoogleUser@Example.COM",
            "name": "María Google",
            "picture": "https://lh3.googleusercontent.com/a/avatar.png",
        },
    )
    first_login = await client.post(
        "/api/auth/google", json={"credential": "valid.google.credential"}
    )
    assert first_login.status_code == 200
    body = first_login.json()
    assert body["user"]["email"] == "googleuser@example.com"
    assert body["user"]["full_name"] == "María Google"
    assert body["user"]["avatar_url"] == "https://lh3.googleusercontent.com/a/avatar.png"
    assert client.cookies.get(REFRESH_COOKIE_NAME) is not None

    # Second login reuses the same user without creating a duplicate.
    second_login = await client.post(
        "/api/auth/google", json={"credential": "valid.google.credential"}
    )
    assert second_login.status_code == 200
    assert second_login.json()["user"]["id"] == body["user"]["id"]


async def test_google_rejects_mismatched_sub_and_revokes_prior_tokens_on_link(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Register a traditional password account first and keep its refresh cookie.
    reg = await client.post(
        "/api/auth/register",
        json={
            "full_name": "Pre Registered",
            "email": "linked@example.com",
            "password": "password123",
        },
    )
    assert reg.status_code == 201
    prior_cookie = client.cookies.get(REFRESH_COOKIE_NAME)
    assert prior_cookie is not None

    monkeypatch.setattr(settings, "google_client_id", "test-google-client-id")
    monkeypatch.setattr(
        google_oauth_service,
        "_verify_google_id_token_sync",
        lambda _cred: {
            "aud": "test-google-client-id",
            "iss": "https://accounts.google.com",
            "email_verified": "true",
            "sub": "google-sub-linked-1",
            "email": "linked@example.com",
            "name": "Pre Registered",
        },
    )
    linked = await client.post(
        "/api/auth/google", json={"credential": "valid.google.credential"}
    )
    assert linked.status_code == 200

    # Linking Google onto an existing password account must revoke prior refresh tokens.
    client.cookies.set(REFRESH_COOKIE_NAME, prior_cookie)
    old_refresh = await client.post("/api/auth/refresh")
    assert old_refresh.status_code == 401

    # Different google_sub claiming the same email must be rejected.
    monkeypatch.setattr(
        google_oauth_service,
        "_verify_google_id_token_sync",
        lambda _cred: {
            "aud": "test-google-client-id",
            "iss": "https://accounts.google.com",
            "email_verified": "true",
            "sub": "google-sub-different",
            "email": "linked@example.com",
        },
    )
    mismatch = await client.post(
        "/api/auth/google", json={"credential": "valid.google.credential"}
    )
    assert mismatch.status_code == 401
    assert mismatch.json()["code"] == "GOOGLE_TOKEN_INVALID"


async def test_refresh_and_logout_enforce_csrf_headers(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    reg = await client.post(
        "/api/auth/register",
        json={
            "full_name": "CSRF Tester",
            "email": "csrf@example.com",
            "password": "password123",
        },
    )
    assert reg.status_code == 201
    cookie = client.cookies.get(REFRESH_COOKIE_NAME)
    assert cookie is not None

    # Untrusted Origin is always rejected.
    bad_origin = await client.post(
        "/api/auth/refresh", headers={"Origin": "https://evil.example"}
    )
    assert bad_origin.status_code == 401

    # When cookie_secure=True (cross-site prod), missing X-Requested-With is rejected.
    client.cookies.set(REFRESH_COOKIE_NAME, cookie)
    monkeypatch.setattr(settings, "cookie_secure", True)
    missing_header = await client.post("/api/auth/refresh")
    assert missing_header.status_code == 401

    client.cookies.set(REFRESH_COOKIE_NAME, cookie)
    ok_refresh = await client.post(
        "/api/auth/refresh",
        headers={"Origin": "http://localhost:5173", "X-Requested-With": "fetch"},
    )
    assert ok_refresh.status_code == 200
