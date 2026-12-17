"""Recurring rules API: scheduled subscriptions, salaries, and due materialization."""

import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import (
    account_not_found,
    category_not_found,
    recurring_end_date_invalid,
    recurring_inactive,
    recurring_not_found,
    transaction_account_inactive,
    transaction_category_inactive,
    transaction_type_mismatch,
)
from app.core.security import get_current_user
from app.models.account import Account
from app.models.category import Category
from app.models.recurring import RecurringRule
from app.models.user import User
from app.schemas.recurring import (
    RecurringMaterializeOut,
    RecurringRuleIn,
    RecurringRuleOut,
    RecurringRunOut,
)
from app.schemas.transaction import AccountRef, CategoryRef, TransactionOut
from app.services import recurring as recurring_service

router = APIRouter(prefix="/api/recurring", tags=["recurring"])


async def _get_owned_rule(
    session: AsyncSession,
    user: User,
    rule_id: uuid.UUID,
    *,
    for_update: bool = False,
) -> RecurringRule:
    query = select(RecurringRule).where(
        RecurringRule.id == rule_id, RecurringRule.user_id == user.id
    )
    if for_update:
        query = query.with_for_update()
    rule = await session.scalar(query)
    if rule is None:
        raise recurring_not_found()
    return rule


async def _resolve_rule_refs(
    session: AsyncSession, user: User, payload: RecurringRuleIn
) -> tuple[Account, Category]:
    account = await session.scalar(
        select(Account).where(Account.id == payload.account_id, Account.user_id == user.id)
    )
    if account is None:
        raise account_not_found()
    category = await session.scalar(
        select(Category).where(
            Category.id == payload.category_id, Category.user_id == user.id
        )
    )
    if category is None:
        raise category_not_found()
    if not account.is_active:
        raise transaction_account_inactive()
    if not category.is_active:
        raise transaction_category_inactive()
    if category.type != payload.type:
        raise transaction_type_mismatch()
    if payload.end_date is not None and payload.end_date < payload.next_run_date:
        raise recurring_end_date_invalid()
    return account, category


@router.get("", response_model=list[RecurringRuleOut])
async def list_recurring_rules(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[RecurringRuleOut]:
    return await recurring_service.list_rules(session, user.id)


@router.post("", response_model=RecurringRuleOut, status_code=status.HTTP_201_CREATED)
async def create_recurring_rule(
    payload: RecurringRuleIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RecurringRuleOut:
    account, category = await _resolve_rule_refs(session, user, payload)
    rule = RecurringRule(
        user_id=user.id,
        account_id=account.id,
        category_id=category.id,
        type=payload.type,
        amount=payload.amount,
        currency=account.currency,
        description=payload.description,
        frequency=payload.frequency,
        next_run_date=payload.next_run_date,
        end_date=payload.end_date,
    )
    session.add(rule)
    await session.commit()
    await session.refresh(rule)
    return recurring_service.to_recurring_out(rule, account, category)


@router.put("/{rule_id}", response_model=RecurringRuleOut)
async def update_recurring_rule(
    rule_id: uuid.UUID,
    payload: RecurringRuleIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RecurringRuleOut:
    rule = await _get_owned_rule(session, user, rule_id)
    account, category = await _resolve_rule_refs(session, user, payload)
    rule.type = payload.type
    rule.amount = payload.amount
    rule.currency = account.currency
    rule.description = payload.description
    rule.account_id = account.id
    rule.category_id = category.id
    rule.frequency = payload.frequency
    rule.next_run_date = payload.next_run_date
    rule.end_date = payload.end_date
    await session.commit()
    await session.refresh(rule)
    return recurring_service.to_recurring_out(rule, account, category)


@router.patch("/{rule_id}/toggle", response_model=RecurringRuleOut)
async def toggle_recurring_rule(
    rule_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RecurringRuleOut:
    rule = await _get_owned_rule(session, user, rule_id)
    rule.is_active = not rule.is_active
    await session.commit()
    await session.refresh(rule)
    account = await session.scalar(select(Account).where(Account.id == rule.account_id))
    category = await session.scalar(select(Category).where(Category.id == rule.category_id))
    assert account is not None and category is not None
    return recurring_service.to_recurring_out(rule, account, category)


@router.delete("/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_recurring_rule(
    rule_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    rule = await _get_owned_rule(session, user, rule_id)
    await session.delete(rule)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/materialize", response_model=RecurringMaterializeOut)
async def materialize_recurring_rules(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RecurringMaterializeOut:
    return await recurring_service.materialize_due_rules(session, user.id)


@router.post("/{rule_id}/run", response_model=RecurringRunOut, status_code=status.HTTP_201_CREATED)
async def run_recurring_rule(
    rule_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RecurringRunOut:
    rule = await _get_owned_rule(session, user, rule_id, for_update=True)
    if not rule.is_active:
        raise recurring_inactive()
    account = await session.scalar(
        select(Account).where(Account.id == rule.account_id, Account.user_id == user.id)
    )
    category = await session.scalar(
        select(Category).where(Category.id == rule.category_id, Category.user_id == user.id)
    )
    if account is None:
        raise account_not_found()
    if category is None:
        raise category_not_found()

    updated_rule, tx = await recurring_service.run_single_rule(
        session, user, rule, account, category
    )
    return RecurringRunOut(
        rule=recurring_service.to_recurring_out(updated_rule, account, category),
        transaction=TransactionOut(
            id=tx.id,
            type=tx.type,
            amount=tx.amount,
            currency=tx.currency,
            transaction_date=tx.transaction_date,
            description=tx.description,
            account=AccountRef(id=account.id, name=account.name, icon_key=account.icon_key),
            destination_account=None,
            category=CategoryRef(
                id=category.id,
                name=category.name,
                type=category.type,
                color=category.color,
                icon_key=category.icon_key,
            ),
            installment_group_id=tx.installment_group_id,
            installment_number=tx.installment_number,
            installment_total=tx.installment_total,
            recurring_rule_id=tx.recurring_rule_id,
        ),
    )
