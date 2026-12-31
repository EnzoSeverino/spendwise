"""Recurring rules application use-cases."""

import uuid
from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.dates import argentina_today
from app.domain.errors import (
    account_not_found,
    category_not_found,
    recurring_end_date_invalid,
    recurring_inactive,
    recurring_not_found,
    transaction_account_inactive,
    transaction_category_inactive,
    transaction_type_mismatch,
)
from app.infrastructure.db.models.account import Account
from app.infrastructure.db.models.category import Category
from app.infrastructure.db.models.recurring import RecurringRule
from app.infrastructure.db.models.transaction import Transaction
from app.infrastructure.db.models.user import User
from app.presentation.schemas.recurring import (
    RecurringMaterializeOut,
    RecurringRuleIn,
    RecurringRuleOut,
    RecurringRunOut,
)
from app.presentation.schemas.transaction import AccountRef, CategoryRef, TransactionOut

MAX_MATERIALIZE_PER_RULE = 24


def advance_date(base: date, frequency: str) -> date:
    if frequency == "weekly":
        return base + timedelta(days=7)
    if frequency == "biweekly":
        return base + timedelta(days=14)
    if frequency == "monthly":
        month_index = base.month
        year = base.year + month_index // 12
        month = month_index % 12 + 1
        return date(year, month, min(base.day, monthrange(year, month)[1]))
    target_year = base.year + 1
    return date(target_year, base.month, min(base.day, monthrange(target_year, base.month)[1]))


def monthly_equivalent(amount: Decimal, frequency: str) -> Decimal:
    if frequency == "weekly":
        factor = Decimal("52") / Decimal("12")
    elif frequency == "biweekly":
        factor = Decimal("26") / Decimal("12")
    elif frequency == "yearly":
        factor = Decimal("1") / Decimal("12")
    else:
        factor = Decimal("1")
    return (amount * factor).quantize(Decimal("0.01"))


def count_due_occurrences(
    rule: RecurringRule, today: date, cap: int = MAX_MATERIALIZE_PER_RULE
) -> int:
    if not rule.is_active:
        return 0
    limit = min(today, rule.end_date) if rule.end_date is not None else today
    cursor = rule.next_run_date
    count = 0
    while cursor <= limit and count < cap:
        count += 1
        cursor = advance_date(cursor, rule.frequency)
    return count


def to_recurring_out(
    rule: RecurringRule,
    account: Account,
    category: Category,
    today: date | None = None,
) -> RecurringRuleOut:
    ref_today = today or argentina_today()
    return RecurringRuleOut(
        id=rule.id,
        type=rule.type,
        amount=rule.amount,
        currency=rule.currency,
        description=rule.description,
        frequency=rule.frequency,
        next_run_date=rule.next_run_date,
        end_date=rule.end_date,
        is_active=rule.is_active,
        due_count=count_due_occurrences(rule, ref_today),
        monthly_equivalent=monthly_equivalent(rule.amount, rule.frequency),
        account=AccountRef(id=account.id, name=account.name, icon_key=account.icon_key),
        category=CategoryRef(
            id=category.id,
            name=category.name,
            type=category.type,
            color=category.color,
            icon_key=category.icon_key,
        ),
    )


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


async def list_rules(session: AsyncSession, user_id: uuid.UUID) -> list[RecurringRuleOut]:
    rows = await session.execute(
        select(RecurringRule, Account, Category)
        .join(Account, RecurringRule.account_id == Account.id)
        .join(Category, RecurringRule.category_id == Category.id)
        .where(RecurringRule.user_id == user_id)
        .order_by(
            RecurringRule.is_active.desc(),
            RecurringRule.next_run_date.asc(),
            RecurringRule.created_at.desc(),
        )
    )
    today = argentina_today()
    return [to_recurring_out(rule, account, category, today) for rule, account, category in rows]


async def create_rule(
    session: AsyncSession, user: User, payload: RecurringRuleIn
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
    return to_recurring_out(rule, account, category)


async def update_rule(
    session: AsyncSession, user: User, rule_id: uuid.UUID, payload: RecurringRuleIn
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
    return to_recurring_out(rule, account, category)


async def toggle_rule(
    session: AsyncSession, user: User, rule_id: uuid.UUID
) -> RecurringRuleOut:
    rule = await _get_owned_rule(session, user, rule_id)
    rule.is_active = not rule.is_active
    await session.commit()
    await session.refresh(rule)
    account = await session.scalar(select(Account).where(Account.id == rule.account_id))
    category = await session.scalar(select(Category).where(Category.id == rule.category_id))
    assert account is not None and category is not None
    return to_recurring_out(rule, account, category)


async def delete_rule(
    session: AsyncSession, user: User, rule_id: uuid.UUID
) -> None:
    rule = await _get_owned_rule(session, user, rule_id)
    await session.delete(rule)
    await session.commit()


async def materialize_due_rules(
    session: AsyncSession, user_id: uuid.UUID
) -> RecurringMaterializeOut:
    today = argentina_today()
    rows = await session.execute(
        select(RecurringRule, Account, Category)
        .join(Account, RecurringRule.account_id == Account.id)
        .join(Category, RecurringRule.category_id == Category.id)
        .where(
            RecurringRule.user_id == user_id,
            RecurringRule.is_active.is_(True),
            RecurringRule.next_run_date <= today,
        )
        .with_for_update(of=RecurringRule, skip_locked=True)
    )
    due_rows = rows.all()
    if not due_rows:
        return RecurringMaterializeOut(generated=0, rules_processed=0)

    rule_ids = [rule.id for rule, _, _ in due_rows]
    existing_dates_rows = await session.execute(
        select(Transaction.recurring_rule_id, Transaction.transaction_date).where(
            Transaction.user_id == user_id,
            Transaction.recurring_rule_id.in_(rule_ids),
        )
    )
    existing_by_rule: dict[uuid.UUID, set[date]] = {}
    for rule_id, tx_date in existing_dates_rows.all():
        if rule_id is not None:
            existing_by_rule.setdefault(rule_id, set()).add(tx_date)

    generated = 0
    rules_processed = 0
    now = datetime.now(timezone.utc)

    for rule, account, category in due_rows:
        if not account.is_active or not category.is_active:
            continue
        limit = min(today, rule.end_date) if rule.end_date is not None else today
        cursor = rule.next_run_date
        seen_dates = existing_by_rule.setdefault(rule.id, set())
        steps = 0
        rule_generated = 0
        while cursor <= limit and steps < MAX_MATERIALIZE_PER_RULE:
            if cursor not in seen_dates:
                session.add(
                    Transaction(
                        user_id=user_id,
                        account_id=account.id,
                        category_id=category.id,
                        type=rule.type,
                        amount=rule.amount,
                        currency=rule.currency,
                        transaction_date=cursor,
                        description=rule.description,
                        recurring_rule_id=rule.id,
                    )
                )
                seen_dates.add(cursor)
                rule_generated += 1
                generated += 1
            cursor = advance_date(cursor, rule.frequency)
            steps += 1

        if steps > 0:
            rule.next_run_date = cursor
            if rule.end_date is not None and rule.next_run_date > rule.end_date:
                rule.is_active = False
            if rule_generated > 0:
                rule.last_generated_at = now
                rules_processed += 1

    await session.commit()
    return RecurringMaterializeOut(generated=generated, rules_processed=rules_processed)


async def run_single_rule(
    session: AsyncSession, user: User, rule_id: uuid.UUID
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
    if not account.is_active:
        raise transaction_account_inactive()
    if not category.is_active:
        raise transaction_category_inactive()

    run_date = rule.next_run_date
    existing = await session.scalar(
        select(Transaction).where(
            Transaction.user_id == user.id,
            Transaction.recurring_rule_id == rule.id,
            Transaction.transaction_date == run_date,
        )
    )
    if existing is None:
        tx = Transaction(
            user_id=user.id,
            account_id=account.id,
            category_id=category.id,
            type=rule.type,
            amount=rule.amount,
            currency=rule.currency,
            transaction_date=run_date,
            description=rule.description,
            recurring_rule_id=rule.id,
        )
        session.add(tx)
    else:
        tx = existing

    rule.next_run_date = advance_date(run_date, rule.frequency)
    if rule.end_date is not None and rule.next_run_date > rule.end_date:
        rule.is_active = False
    rule.last_generated_at = datetime.now(timezone.utc)

    await session.commit()
    await session.refresh(rule)
    await session.refresh(tx)

    return RecurringRunOut(
        rule=to_recurring_out(rule, account, category),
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
