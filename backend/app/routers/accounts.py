"""Accounts API (BR-04/05/08/10/11): per-user CRUD with computed balances."""

import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import exists, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import account_currency_immutable, account_name_taken, account_not_found
from app.core.security import get_current_user
from app.models.account import Account
from app.models.recurring import RecurringRule
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.account import AccountIn, AccountOut, AccountUpdateIn
from app.services.balances import current_balances

router = APIRouter(prefix="/api/accounts", tags=["accounts"])


async def _has_history(session: AsyncSession, account: Account) -> bool:
    """BR-10 seam: ask the transactions table before deleting (D8).

    A referenced account is archived instead of physically deleted, so its
    movements stay intact and historical calculations keep working.
    """
    return bool(
        await session.scalar(
            select(
                exists().where(
                    Transaction.user_id == account.user_id,
                    (Transaction.account_id == account.id)
                    | (Transaction.destination_account_id == account.id),
                )
                | exists().where(
                    RecurringRule.user_id == account.user_id,
                    RecurringRule.account_id == account.id,
                )
            )
        )
    )


async def _get_owned_account(
    session: AsyncSession,
    user: User,
    account_id: uuid.UUID,
    *,
    active_only: bool = False,
    for_update: bool = False,
) -> Account:
    query = select(Account).where(Account.id == account_id, Account.user_id == user.id)
    if active_only:
        query = query.where(Account.is_active.is_(True))
    if for_update:
        query = query.with_for_update()
    account = await session.scalar(query)
    if account is None:
        # BR-05: unknown and foreign ids share the same 404, no leak.
        raise account_not_found()
    return account


async def _ensure_name_free(
    session: AsyncSession, user: User, name: str, *, exclude_id: uuid.UUID | None = None
) -> None:
    """BR-11 pre-check for the friendly 409 (the partial index is the backstop)."""
    query = select(Account.id).where(
        Account.user_id == user.id,
        func.lower(Account.name) == name.lower(),
        Account.is_active.is_(True),
    )
    if exclude_id is not None:
        query = query.where(Account.id != exclude_id)
    if await session.scalar(query) is not None:
        raise account_name_taken()


def _to_out(account: Account, current_balance: Decimal) -> AccountOut:
    return AccountOut(
        id=account.id,
        name=account.name,
        type=account.type,
        icon_key=account.icon_key,
        initial_balance=account.initial_balance,
        current_balance=current_balance,
        currency=account.currency,
        is_active=account.is_active,
    )


async def _balance_of(session: AsyncSession, user: User, account: Account) -> Decimal:
    balances = await current_balances(session, user.id)
    return balances.get(account.id, account.initial_balance)


@router.get("", response_model=list[AccountOut])
async def list_accounts(
    user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)
) -> list[AccountOut]:
    result = await session.scalars(
        select(Account)
        .where(Account.user_id == user.id, Account.is_active.is_(True))
        .order_by(func.lower(Account.name))
    )
    accounts = result.all()
    balances = await current_balances(session, user.id)
    return [
        _to_out(account, balances.get(account.id, account.initial_balance))
        for account in accounts
    ]


@router.post("", response_model=AccountOut, status_code=status.HTTP_201_CREATED)
async def create_account(
    payload: AccountIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> AccountOut:
    await _ensure_name_free(session, user, payload.name)
    account = Account(
        user_id=user.id,
        name=payload.name,
        type=payload.type,
        icon_key=payload.icon_key,
        initial_balance=payload.initial_balance,
        currency=payload.currency,
    )
    session.add(account)
    try:
        await session.commit()
    except IntegrityError:
        # Race backstop: the partial unique index caught a concurrent create.
        await session.rollback()
        raise account_name_taken() from None
    await session.refresh(account)
    return _to_out(account, account.initial_balance)


@router.put("/{account_id}", response_model=AccountOut)
async def update_account(
    account_id: uuid.UUID,
    payload: AccountUpdateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> AccountOut:
    account = await _get_owned_account(
        session, user, account_id, active_only=True, for_update=True
    )
    await _ensure_name_free(session, user, payload.name, exclude_id=account.id)
    if payload.currency != account.currency:
        if await _has_history(session, account):
            raise account_currency_immutable()
        account.currency = payload.currency
    account.name = payload.name
    account.type = payload.type
    account.icon_key = payload.icon_key
    account.initial_balance = payload.initial_balance
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise account_name_taken() from None
    await session.refresh(account)
    return _to_out(account, await _balance_of(session, user, account))


@router.delete("/{account_id}", response_model=None)
async def delete_account(
    account_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response | AccountOut:
    account = await _get_owned_account(session, user, account_id)
    if await _has_history(session, account):
        # BR-10 archive branch (change-03 D4 contract): 200 with the archived
        # account; the row and its movements stay intact.
        account.is_active = False
        await session.commit()
        await session.refresh(account)
        return _to_out(account, await _balance_of(session, user, account))
    try:
        await session.delete(account)
        await session.commit()
    except IntegrityError:
        # Concurrent movement inserted between _has_history and delete: fall
        # back to BR-10 archiving instead of leaking an FK 500.
        await session.rollback()
        account = await _get_owned_account(session, user, account_id)
        if not await _has_history(session, account):
            raise
        account.is_active = False
        await session.commit()
        await session.refresh(account)
        return _to_out(account, await _balance_of(session, user, account))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
