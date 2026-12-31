"""Authentication and user profile thin HTTP router."""

from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.application import auth as auth_service
from app.application import refresh_tokens as refresh_service
from app.domain.errors import AppError
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_session
from app.presentation.cookies import (
    REFRESH_COOKIE_NAME,
    clear_refresh_cookie,
    set_refresh_cookie,
    verify_cookie_csrf,
)
from app.presentation.dependencies import get_current_user
from app.presentation.error_handlers import error_envelope
from app.presentation.schemas.user import (
    GoogleLoginIn,
    LoginIn,
    PasswordChangeIn,
    ProfileUpdateIn,
    RegisterIn,
    TokenEnvelope,
    UserOut,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenEnvelope, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterIn,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope:
    envelope, raw_refresh = await auth_service.register_user(session, payload)
    set_refresh_cookie(response, raw_refresh)
    return envelope


@router.post("/login", response_model=TokenEnvelope)
async def login(
    payload: LoginIn,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope:
    envelope, raw_refresh = await auth_service.login_user(session, payload)
    set_refresh_cookie(response, raw_refresh)
    return envelope


@router.post("/demo", response_model=TokenEnvelope)
async def demo(
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope:
    clear_refresh_cookie(response)
    return await auth_service.login_demo(session)


@router.post("/refresh", response_model=TokenEnvelope)
async def refresh_session(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope | JSONResponse:
    raw_cookie = request.cookies.get(REFRESH_COOKIE_NAME)
    try:
        verify_cookie_csrf(request)
        user, new_raw = await refresh_service.rotate_refresh_token(session, raw_cookie)
    except AppError as exc:
        err_response = JSONResponse(
            status_code=exc.status_code,
            content=error_envelope(exc.code, exc.message),
        )
        clear_refresh_cookie(err_response)
        return err_response
    set_refresh_cookie(response, new_raw)
    return auth_service.issue_token_envelope(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> None:
    verify_cookie_csrf(request)
    raw_cookie = request.cookies.get(REFRESH_COOKIE_NAME)
    await refresh_service.revoke_single_token(session, raw_cookie)
    clear_refresh_cookie(response)


@router.post("/google", response_model=TokenEnvelope)
async def google_login(
    payload: GoogleLoginIn,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope:
    envelope, raw_refresh = await auth_service.login_google(session, payload)
    set_refresh_cookie(response, raw_refresh)
    return envelope


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(user)


@router.patch("/me", response_model=TokenEnvelope)
async def update_profile(
    payload: ProfileUpdateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> TokenEnvelope:
    return await auth_service.update_profile(session, user, payload)


@router.put("/password", status_code=status.HTTP_204_NO_CONTENT)
async def change_password(
    payload: PasswordChangeIn,
    response: Response,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> None:
    raw_refresh = await auth_service.change_password(session, user, payload)
    set_refresh_cookie(response, raw_refresh)
