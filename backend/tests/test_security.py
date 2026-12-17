"""Unit tests for password hashing and JWT access tokens (no database)."""

import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
import pytest

from app.core import security


def test_hash_password_produces_a_salted_hash() -> None:
    """The stored credential is a bcrypt hash, never the plain password."""
    password_hash = security.hash_password("s3cret-password")

    assert password_hash != "s3cret-password"
    assert bcrypt.checkpw(b"s3cret-password", password_hash.encode("utf-8"))


def test_verify_password_round_trip() -> None:
    password_hash = security.hash_password("s3cret-password")

    assert security.verify_password("s3cret-password", password_hash) is True
    assert security.verify_password("wrong-password", password_hash) is False


def test_verify_password_survives_malformed_hash() -> None:
    assert security.verify_password("s3cret-password", "not-a-bcrypt-hash") is False


def test_create_and_decode_access_token_valid() -> None:
    user_id = uuid.uuid4()

    token = security.create_access_token(user_id=user_id, email="a@b.com", is_demo=False)
    claims = security.decode_access_token(token)

    assert claims["sub"] == str(user_id)
    assert claims["email"] == "a@b.com"
    assert claims["is_demo"] is False
    assert claims["exp"] > datetime.now(timezone.utc).timestamp()


def test_decode_access_token_rejects_expired_token() -> None:
    expired = jwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "email": "a@b.com",
            "is_demo": False,
            "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
        },
        security.settings.secret_key,
        algorithm=security.ALGORITHM,
    )

    with pytest.raises(jwt.ExpiredSignatureError):
        security.decode_access_token(expired)


def test_decode_access_token_rejects_forged_token() -> None:
    forged = jwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "email": "a@b.com",
            "is_demo": False,
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        },
        "attacker-secret-key-at-least-32-bytes",
        algorithm=security.ALGORITHM,
    )

    with pytest.raises(jwt.InvalidSignatureError):
        security.decode_access_token(forged)


def test_decode_access_token_rejects_garbage_token() -> None:
    with pytest.raises(jwt.PyJWTError):
        security.decode_access_token("not.a.token")


def test_decode_access_token_requires_exp_and_sub_claims() -> None:
    missing_exp = jwt.encode(
        {"sub": str(uuid.uuid4()), "email": "a@b.com", "is_demo": False},
        security.settings.secret_key,
        algorithm=security.ALGORITHM,
    )
    missing_sub = jwt.encode(
        {
            "email": "a@b.com",
            "is_demo": False,
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        },
        security.settings.secret_key,
        algorithm=security.ALGORITHM,
    )

    with pytest.raises(jwt.MissingRequiredClaimError):
        security.decode_access_token(missing_exp)
    with pytest.raises(jwt.MissingRequiredClaimError):
        security.decode_access_token(missing_sub)
