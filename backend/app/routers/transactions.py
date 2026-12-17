"""Transactions API (BR-02/04/05/16/17/18): per-user movements with validated refs."""

import csv
import io
import uuid
from calendar import monthrange
from datetime import date
from decimal import ROUND_DOWN, Decimal
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.core.db import get_session
from app.core.errors import (
    account_not_found,
    category_not_found,
    date_filter_conflict,
    date_range_invalid,
    installment_amount_too_small,
    installments_expense_only,
    transaction_account_inactive,
    transaction_category_inactive,
    transaction_category_required,
    transaction_destination_forbidden,
    transaction_not_found,
    transaction_type_mismatch,
    transfer_category_forbidden,
    transfer_currency_mismatch,
    transfer_destination_required,
    transfer_same_account,
)
from app.core.security import get_current_user
from app.models.account import Account
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.account import CurrencyCode
from app.schemas.transaction import (
    AccountRef,
    CategoryRef,
    TransactionIn,
    TransactionOut,
    TransactionPageOut,
    TransactionType,
    TransactionUpdateIn,
)
from app.services.dashboard import MONTH_PATTERN, month_start, next_month_start

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


async def _get_owned_transaction(
    session: AsyncSession, user: User, transaction_id: uuid.UUID
) -> Transaction:
    transaction = await session.scalar(
        select(Transaction).where(
            Transaction.id == transaction_id, Transaction.user_id == user.id
        )
    )
    if transaction is None:
        # BR-05: unknown and foreign ids share the same 404, no leak.
        raise transaction_not_found()
    return transaction


async def _resolve_references(
    session: AsyncSession,
    user: User,
    *,
    account_id: uuid.UUID,
    category_id: uuid.UUID | None,
    destination_account_id: uuid.UUID | None,
    transaction_type: str,
) -> tuple[Account, Category | None, Account | None]:
    """Validate ownership, active state, and type-specific references (BR-16)."""
    if transaction_type == "transfer":
        if category_id is not None:
            raise transfer_category_forbidden()
        if destination_account_id is None:
            raise transfer_destination_required()
        if destination_account_id == account_id:
            raise transfer_same_account()
        account = await session.scalar(
            select(Account).where(Account.id == account_id, Account.user_id == user.id)
        )
        if account is None:
            raise account_not_found()
        dest_account = await session.scalar(
            select(Account).where(
                Account.id == destination_account_id, Account.user_id == user.id
            )
        )
        if dest_account is None:
            raise account_not_found()
        if not account.is_active or not dest_account.is_active:
            raise transaction_account_inactive()
        if account.currency != dest_account.currency:
            raise transfer_currency_mismatch()
        return account, None, dest_account

    if destination_account_id is not None:
        raise transaction_destination_forbidden()
    if category_id is None:
        raise transaction_category_required()

    account = await session.scalar(
        select(Account).where(Account.id == account_id, Account.user_id == user.id)
    )
    if account is None:
        # BR-05: unknown and foreign ids share the same no-leak envelope.
        raise account_not_found()
    category = await session.scalar(
        select(Category).where(Category.id == category_id, Category.user_id == user.id)
    )
    if category is None:
        raise category_not_found()
    if not account.is_active:
        raise transaction_account_inactive()
    if not category.is_active:
        raise transaction_category_inactive()
    if category.type != transaction_type:
        raise transaction_type_mismatch()
    return account, category, None


def _to_out(
    transaction: Transaction,
    account: Account,
    category: Category | None,
    destination_account: Account | None,
) -> TransactionOut:
    return TransactionOut(
        id=transaction.id,
        type=transaction.type,
        amount=transaction.amount,
        currency=transaction.currency,
        transaction_date=transaction.transaction_date,
        description=transaction.description,
        account=AccountRef(id=account.id, name=account.name, icon_key=account.icon_key),
        destination_account=(
            AccountRef(
                id=destination_account.id,
                name=destination_account.name,
                icon_key=destination_account.icon_key,
            )
            if destination_account is not None
            else None
        ),
        category=(
            CategoryRef(
                id=category.id,
                name=category.name,
                type=category.type,
                color=category.color,
                icon_key=category.icon_key,
            )
            if category is not None
            else None
        ),
        installment_group_id=transaction.installment_group_id,
        installment_number=transaction.installment_number,
        installment_total=transaction.installment_total,
        recurring_rule_id=transaction.recurring_rule_id,
    )


def _add_months(base_date: date, months: int) -> date:
    month_index = base_date.month - 1 + months
    year = base_date.year + month_index // 12
    month = month_index % 12 + 1
    return date(year, month, min(base_date.day, monthrange(year, month)[1]))


def _split_installment_amounts(total: Decimal, count: int) -> list[Decimal]:
    base_share = (total / Decimal(count)).quantize(Decimal("0.01"), rounding=ROUND_DOWN)
    if base_share <= 0:
        raise installment_amount_too_small()
    remainder = (total - base_share * count).quantize(Decimal("0.01"))
    return [base_share + remainder, *[base_share] * (count - 1)]


def _csv_cell(value: str) -> str:
    """Neutralize spreadsheet formula injection (leading =, +, -, @, tab, CR)."""
    if value and value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{value}"
    return value


def _build_transaction_filters(
    user: User,
    *,
    movement_type: TransactionType | None,
    category_id: uuid.UUID | None,
    account_id: uuid.UUID | None,
    month: str | None,
    date_from: date | None,
    date_to: date | None,
    search: str | None,
    currency: CurrencyCode | None = None,
) -> list[object]:
    # D5: month XOR date range keeps the date semantics unambiguous.
    if month is not None and (date_from is not None or date_to is not None):
        raise date_filter_conflict()
    if date_from is not None and date_to is not None and date_from > date_to:
        raise date_range_invalid()

    filters: list[object] = [Transaction.user_id == user.id]
    if movement_type is not None:
        filters.append(Transaction.type == movement_type)
    if category_id is not None:
        filters.append(Transaction.category_id == category_id)
    if currency is not None:
        filters.append(Transaction.currency == currency)
    if account_id is not None:
        filters.append(
            (Transaction.account_id == account_id)
            | (Transaction.destination_account_id == account_id)
        )
    if month is not None:
        filters.append(Transaction.transaction_date >= month_start(month))
        filters.append(Transaction.transaction_date < next_month_start(month))
    if date_from is not None:
        filters.append(Transaction.transaction_date >= date_from)
    if date_to is not None:
        filters.append(Transaction.transaction_date <= date_to)
    term = search.strip() if search is not None else ""
    if term:
        escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        filters.append(Transaction.description.ilike(f"%{escaped}%", escape="\\"))
    return filters


@router.get("", response_model=TransactionPageOut)
async def list_transactions(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    page: int = Query(1, ge=1, le=10000),
    page_size: int = Query(20, ge=1, le=100),
    movement_type: TransactionType | None = Query(default=None, alias="type"),
    category_id: uuid.UUID | None = None,
    account_id: uuid.UUID | None = None,
    currency: CurrencyCode | None = None,
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
    date_from: date | None = None,
    date_to: date | None = None,
    search: str | None = Query(default=None, max_length=140),
) -> TransactionPageOut:
    filters = _build_transaction_filters(
        user,
        movement_type=movement_type,
        category_id=category_id,
        account_id=account_id,
        month=month,
        date_from=date_from,
        date_to=date_to,
        search=search,
        currency=currency,
    )

    DestinationAccount = aliased(Account)
    total = await session.scalar(
        select(func.count()).select_from(Transaction).where(*filters)
    )
    result = await session.execute(
        select(Transaction, Account, Category, DestinationAccount)
        .join(Account, Transaction.account_id == Account.id)
        .outerjoin(Category, Transaction.category_id == Category.id)
        .outerjoin(
            DestinationAccount, Transaction.destination_account_id == DestinationAccount.id
        )
        .where(*filters)
        # BR-17: fixed order, no sort parameter.
        .order_by(Transaction.transaction_date.desc(), Transaction.created_at.desc())
        .limit(page_size)
        .offset((page - 1) * page_size)
    )
    items = [
        _to_out(transaction, account, category, dest_account)
        for transaction, account, category, dest_account in result
    ]
    return TransactionPageOut(items=items, total=total or 0, page=page, page_size=page_size)


@router.get("/export")
async def export_transactions(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    movement_type: TransactionType | None = Query(default=None, alias="type"),
    category_id: uuid.UUID | None = None,
    account_id: uuid.UUID | None = None,
    currency: CurrencyCode | None = None,
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
    date_from: date | None = None,
    date_to: date | None = None,
    search: str | None = Query(default=None, max_length=140),
) -> Response:
    filters = _build_transaction_filters(
        user,
        movement_type=movement_type,
        category_id=category_id,
        account_id=account_id,
        month=month,
        date_from=date_from,
        date_to=date_to,
        search=search,
        currency=currency,
    )
    DestinationAccount = aliased(Account)
    result = await session.execute(
        select(Transaction, Account, Category, DestinationAccount)
        .join(Account, Transaction.account_id == Account.id)
        .outerjoin(Category, Transaction.category_id == Category.id)
        .outerjoin(
            DestinationAccount, Transaction.destination_account_id == DestinationAccount.id
        )
        .where(*filters)
        .order_by(Transaction.transaction_date.desc(), Transaction.created_at.desc())
    )

    buffer = io.StringIO()
    buffer.write("\ufeff")
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(["Fecha", "Tipo", "Categoría", "Cuenta", "Descripción", "Monto", "Moneda"])
    for transaction, account, category, dest_account in result:
        type_label = (
            "Transferencia"
            if transaction.type == "transfer"
            else "Ingreso"
            if transaction.type == "income"
            else "Gasto"
        )
        category_label = "Transferencia" if category is None else category.name
        account_label = (
            f"{account.name} → {dest_account.name}"
            if dest_account is not None
            else account.name
        )
        writer.writerow(
            [
                transaction.transaction_date.isoformat(),
                type_label,
                _csv_cell(category_label),
                _csv_cell(account_label),
                _csv_cell(transaction.description or ""),
                f"{transaction.amount:.2f}",
                transaction.currency,
            ]
        )

    return Response(
        content=buffer.getvalue().encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="spendwise-movimientos.csv"'},
    )


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    payload: TransactionIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> TransactionOut:
    if payload.installments > 1 and payload.type != "expense":
        raise installments_expense_only()

    account, category, dest_account = await _resolve_references(
        session,
        user,
        account_id=payload.account_id,
        category_id=payload.category_id,
        destination_account_id=payload.destination_account_id,
        transaction_type=payload.type,
    )

    if payload.installments > 1:
        amounts = (
            _split_installment_amounts(payload.amount, payload.installments)
            if payload.amount_is_total
            else [payload.amount] * payload.installments
        )
        group_id = uuid.uuid4()
        rows: list[Transaction] = []
        for idx, cuota_amount in enumerate(amounts):
            row = Transaction(
                user_id=user.id,
                account_id=account.id,
                category_id=category.id if category is not None else None,
                destination_account_id=None,
                type=payload.type,
                amount=cuota_amount,
                currency=account.currency,
                transaction_date=_add_months(payload.transaction_date, idx),
                description=payload.description,
                installment_group_id=group_id,
                installment_number=idx + 1,
                installment_total=payload.installments,
            )
            session.add(row)
            rows.append(row)
        await session.commit()
        await session.refresh(rows[0])
        return _to_out(rows[0], account, category, None)

    transaction = Transaction(
        user_id=user.id,
        account_id=account.id,
        category_id=category.id if category is not None else None,
        destination_account_id=dest_account.id if dest_account is not None else None,
        type=payload.type,
        amount=payload.amount,
        currency=account.currency,
        transaction_date=payload.transaction_date,
        description=payload.description,
    )
    session.add(transaction)
    await session.commit()
    await session.refresh(transaction)
    return _to_out(transaction, account, category, dest_account)


@router.put("/{transaction_id}", response_model=TransactionOut)
async def update_transaction(
    transaction_id: uuid.UUID,
    payload: TransactionUpdateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> TransactionOut:
    transaction = await _get_owned_transaction(session, user, transaction_id)
    # D4: full replacement; revalidate everything before touching the row so a
    # rejected update leaves the transaction unchanged.
    account, category, dest_account = await _resolve_references(
        session,
        user,
        account_id=payload.account_id,
        category_id=payload.category_id,
        destination_account_id=payload.destination_account_id,
        transaction_type=payload.type,
    )
    transaction.type = payload.type
    transaction.amount = payload.amount
    transaction.currency = account.currency
    transaction.transaction_date = payload.transaction_date
    transaction.account_id = account.id
    transaction.category_id = category.id if category is not None else None
    transaction.destination_account_id = dest_account.id if dest_account is not None else None
    transaction.description = payload.description
    await session.commit()
    await session.refresh(transaction)
    return _to_out(transaction, account, category, dest_account)


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_transaction(
    transaction_id: uuid.UUID,
    scope: Literal["single", "group"] = Query(default="single"),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    transaction = await _get_owned_transaction(session, user, transaction_id)
    if scope == "group" and transaction.installment_group_id is not None:
        await session.execute(
            delete(Transaction).where(
                Transaction.user_id == user.id,
                Transaction.installment_group_id == transaction.installment_group_id,
            )
        )
    else:
        await session.delete(transaction)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
