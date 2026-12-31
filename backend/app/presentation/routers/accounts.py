"""Accounts thin HTTP router."""

import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.application import accounts as accounts_service
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_session
from app.presentation.dependencies import get_current_user
from app.presentation.schemas.account import AccountIn, AccountOut, AccountUpdateIn

router = APIRouter(prefix="/api/accounts", tags=["accounts"])


@router.get("", response_model=list[AccountOut])
async def list_accounts(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[AccountOut]:
    return await accounts_service.list_accounts(session, user)


@router.post("", response_model=AccountOut, status_code=status.HTTP_201_CREATED)
async def create_account(
    payload: AccountIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> AccountOut:
    return await accounts_service.create_account(session, user, payload)


@router.put("/{account_id}", response_model=AccountOut)
async def update_account(
    account_id: uuid.UUID,
    payload: AccountUpdateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> AccountOut:
    return await accounts_service.update_account(session, user, account_id, payload)


@router.delete("/{account_id}", response_model=None)
async def delete_account(
    account_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response | AccountOut:
    archived = await accounts_service.delete_account(session, user, account_id)
    if archived is not None:
        return archived
    return Response(status_code=status.HTTP_204_NO_CONTENT)
