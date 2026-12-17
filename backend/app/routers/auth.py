import secrets

from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from app.core.db import get_session
from app.core.errors import (
    AppError,
    demo_read_only,
    email_already_registered,
    error_envelope,
    google_token_invalid,
    invalid_credentials,
    invalid_current_password,
)
from app.models.user import User
from app.schemas.user import (
    GoogleLoginIn,
    LoginIn,
    PasswordChangeIn,
    ProfileUpdateIn,
    RegisterIn,
    TokenEnvelope,
    UserOut,
)
from app.services import google_oauth as google_oauth_service
from app.services import refresh_tokens as refresh_service
from app.services.demo_seed import DEMO_EMAIL, get_or_create_demo_user
from app.services.user_seed import seed_starter_data

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _issue_token(user: User) -> TokenEnvelope:
    return TokenEnvelope(
        user=UserOut.model_validate(user),
        access_token=security.create_access_token(
            user_id=user.id, email=user.email, is_demo=user.is_demo
        ),
        token_type="bearer",
    )


@router.post("/register", response_model=TokenEnvelope, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterIn,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope:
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
        # D6: add → flush → seed → single commit is atomic; a failed email
        # collision (or any seed constraint) leaves nothing persisted.
        await session.flush()
        await seed_starter_data(session, user)
        raw_refresh = await refresh_service.issue_refresh_token(session, user.id)
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise email_already_registered() from None
    await session.refresh(user)
    refresh_service.set_refresh_cookie(response, raw_refresh)
    return _issue_token(user)


@router.post("/login", response_model=TokenEnvelope)
async def login(
    payload: LoginIn,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope:
    user = await session.scalar(select(User).where(User.email == payload.email.lower()))
    # Always run bcrypt verification (against a dummy hash when missing/demo) so
    # response timing never leaks whether an email is registered.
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
    refresh_service.set_refresh_cookie(response, raw_refresh)
    return _issue_token(user)


@router.post("/demo", response_model=TokenEnvelope)
async def demo(
    response: Response, session: AsyncSession = Depends(get_session)
) -> TokenEnvelope:
    user = await get_or_create_demo_user(session)
    refresh_service.clear_refresh_cookie(response)
    return _issue_token(user)


@router.post("/refresh", response_model=TokenEnvelope)
async def refresh_session(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope | JSONResponse:
    raw_cookie = request.cookies.get(refresh_service.REFRESH_COOKIE_NAME)
    try:
        refresh_service.verify_cookie_csrf(request)
        user, new_raw = await refresh_service.rotate_refresh_token(session, raw_cookie)
    except AppError as exc:
        err_response = JSONResponse(
            status_code=exc.status_code,
            content=error_envelope(exc.code, exc.message),
        )
        refresh_service.clear_refresh_cookie(err_response)
        return err_response
    refresh_service.set_refresh_cookie(response, new_raw)
    return _issue_token(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> None:
    refresh_service.verify_cookie_csrf(request)
    raw_cookie = request.cookies.get(refresh_service.REFRESH_COOKIE_NAME)
    await refresh_service.revoke_single_token(session, raw_cookie)
    refresh_service.clear_refresh_cookie(response)


@router.post("/google", response_model=TokenEnvelope)
async def google_login(
    payload: GoogleLoginIn,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope:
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
    refresh_service.set_refresh_cookie(response, raw_refresh)
    return _issue_token(user)


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(security.get_current_user)) -> UserOut:
    return UserOut.model_validate(user)


@router.patch("/me", response_model=TokenEnvelope)
async def update_profile(
    payload: ProfileUpdateIn,
    user: User = Depends(security.get_current_user),
    session: AsyncSession = Depends(get_session),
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
    return _issue_token(user)


@router.put("/password", status_code=status.HTTP_204_NO_CONTENT)
async def change_password(
    payload: PasswordChangeIn,
    response: Response,
    user: User = Depends(security.get_current_user),
    session: AsyncSession = Depends(get_session),
) -> None:
    if user.is_demo:
        raise demo_read_only()
    if not await security.verify_password_async(payload.current_password, user.password_hash):
        raise invalid_current_password()
    user.password_hash = await security.hash_password_async(payload.new_password)
    await refresh_service.revoke_all_user_tokens(session, user.id)
    raw_refresh = await refresh_service.issue_refresh_token(session, user.id)
    await session.commit()
    refresh_service.set_refresh_cookie(response, raw_refresh)
