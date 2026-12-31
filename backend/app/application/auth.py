"""Authentication and user profile application use-cases."""

import secrets

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.application import refresh_tokens as refresh_service
from app.application.demo_seed import DEMO_EMAIL, get_or_create_demo_user
from app.application.user_seed import seed_starter_data
from app.core import security
from app.domain.errors import (
    demo_read_only,
    email_already_registered,
    google_token_invalid,
    invalid_credentials,
    invalid_current_password,
)
from app.infrastructure.db.models.user import User
from app.infrastructure.external import google_oauth as google_oauth_service
from app.presentation.schemas.user import (
    GoogleLoginIn,
    LoginIn,
    PasswordChangeIn,
    ProfileUpdateIn,
    RegisterIn,
    TokenEnvelope,
    UserOut,
)


def issue_token_envelope(user: User) -> TokenEnvelope:
    return TokenEnvelope(
        user=UserOut.model_validate(user),
        access_token=security.create_access_token(
            user_id=user.id, email=user.email, is_demo=user.is_demo
        ),
        token_type="bearer",
    )


async def register_user(
    session: AsyncSession, payload: RegisterIn
) -> tuple[TokenEnvelope, str]:
    email = payload.email.lower()
    if email == DEMO_EMAIL:
        raise email_already_registered()
    user = User(
        email=email,
        password_hash=await security.hash_password_async(payload.password),
        full_name=payload.full_name,
    )
    session.add(user)
    try:
        await session.flush()
        await seed_starter_data(session, user)
        raw_refresh = await refresh_service.issue_refresh_token(session, user.id)
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise email_already_registered() from None
    await session.refresh(user)
    return issue_token_envelope(user), raw_refresh


async def login_user(
    session: AsyncSession, payload: LoginIn
) -> tuple[TokenEnvelope, str]:
    user = await session.scalar(select(User).where(User.email == payload.email.lower()))
    target_hash = (
        user.password_hash
        if user is not None and not user.is_demo
        else security.DUMMY_PASSWORD_HASH
    )
    password_ok = await security.verify_password_async(payload.password, target_hash)
    if user is None or user.is_demo or not password_ok:
        raise invalid_credentials()
    raw_refresh = await refresh_service.issue_refresh_token(session, user.id)
    await session.commit()
    return issue_token_envelope(user), raw_refresh


async def login_demo(session: AsyncSession) -> TokenEnvelope:
    user = await get_or_create_demo_user(session)
    return issue_token_envelope(user)


async def login_google(
    session: AsyncSession, payload: GoogleLoginIn
) -> tuple[TokenEnvelope, str]:
    identity = await google_oauth_service.verify_google_credential(payload.credential)
    user = await session.scalar(select(User).where(User.google_sub == identity.sub))
    if user is None:
        user = await session.scalar(select(User).where(User.email == identity.email))
        if user is not None and user.google_sub is not None and user.google_sub != identity.sub:
            raise google_token_invalid()

    if user is not None:
        if user.is_demo:
            raise invalid_credentials()
        if user.google_sub is None:
            user.google_sub = identity.sub
            await refresh_service.revoke_all_user_tokens(session, user.id)
        if user.avatar_url is None and identity.avatar_url is not None:
            user.avatar_url = identity.avatar_url
        raw_refresh = await refresh_service.issue_refresh_token(session, user.id)
        await session.commit()
    else:
        user = User(
            email=identity.email,
            password_hash=await security.hash_password_async(secrets.token_urlsafe(32)),
            full_name=identity.full_name,
            avatar_url=identity.avatar_url,
            google_sub=identity.sub,
        )
        session.add(user)
        try:
            await session.flush()
            await seed_starter_data(session, user)
            raw_refresh = await refresh_service.issue_refresh_token(session, user.id)
            await session.commit()
        except IntegrityError:
            await session.rollback()
            existing = await session.scalar(select(User).where(User.google_sub == identity.sub))
            if existing is None:
                raise google_token_invalid() from None
            user = existing
            raw_refresh = await refresh_service.issue_refresh_token(session, user.id)
            await session.commit()

    await session.refresh(user)
    return issue_token_envelope(user), raw_refresh


async def update_profile(
    session: AsyncSession, user: User, payload: ProfileUpdateIn
) -> TokenEnvelope:
    if user.is_demo:
        raise demo_read_only()
    email = payload.email.lower()
    if email == DEMO_EMAIL:
        raise email_already_registered()
    user.full_name = payload.full_name
    user.email = email
    user.avatar_url = payload.avatar_url
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise email_already_registered() from None
    await session.refresh(user)
    return issue_token_envelope(user)


async def change_password(
    session: AsyncSession, user: User, payload: PasswordChangeIn
) -> str:
    if user.is_demo:
        raise demo_read_only()
    if not await security.verify_password_async(payload.current_password, user.password_hash):
        raise invalid_current_password()
    user.password_hash = await security.hash_password_async(payload.new_password)
    await refresh_service.revoke_all_user_tokens(session, user.id)
    raw_refresh = await refresh_service.issue_refresh_token(session, user.id)
    await session.commit()
    return raw_refresh
