from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from app.core.db import get_session
from app.core.errors import email_already_registered, invalid_credentials
from app.models.user import User
from app.schemas.user import LoginIn, RegisterIn, TokenEnvelope, UserOut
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
    payload: RegisterIn, session: AsyncSession = Depends(get_session)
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
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise email_already_registered() from None
    await session.refresh(user)
    return _issue_token(user)


@router.post("/login", response_model=TokenEnvelope)
async def login(payload: LoginIn, session: AsyncSession = Depends(get_session)) -> TokenEnvelope:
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
    return _issue_token(user)


@router.post("/demo", response_model=TokenEnvelope)
async def demo(session: AsyncSession = Depends(get_session)) -> TokenEnvelope:
    user = await get_or_create_demo_user(session)
    return _issue_token(user)


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(security.get_current_user)) -> UserOut:
    return UserOut.model_validate(user)
