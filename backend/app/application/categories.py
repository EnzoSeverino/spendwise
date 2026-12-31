"""Categories application use-cases (BR-04/05/12/14/15)."""

import uuid

from sqlalchemy import exists, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.errors import category_name_taken, category_not_found
from app.infrastructure.db.models.budget import Budget
from app.infrastructure.db.models.category import Category
from app.infrastructure.db.models.recurring import RecurringRule
from app.infrastructure.db.models.transaction import Transaction
from app.infrastructure.db.models.user import User
from app.presentation.schemas.category import CategoryIn, CategoryOut, CategoryUpdateIn


async def _has_history(session: AsyncSession, category: Category) -> bool:
    return bool(
        await session.scalar(
            select(
                exists().where(
                    Transaction.user_id == category.user_id,
                    Transaction.category_id == category.id,
                )
                | exists().where(
                    Budget.user_id == category.user_id,
                    Budget.category_id == category.id,
                )
                | exists().where(
                    RecurringRule.user_id == category.user_id,
                    RecurringRule.category_id == category.id,
                )
            )
        )
    )


async def _get_owned_category(
    session: AsyncSession,
    user: User,
    category_id: uuid.UUID,
    *,
    active_only: bool = False,
) -> Category:
    query = select(Category).where(Category.id == category_id, Category.user_id == user.id)
    if active_only:
        query = query.where(Category.is_active.is_(True))
    category = await session.scalar(query)
    if category is None:
        raise category_not_found()
    return category


async def _ensure_name_free(
    session: AsyncSession,
    user: User,
    name: str,
    category_type: str,
    *,
    exclude_id: uuid.UUID | None = None,
) -> None:
    query = select(Category.id).where(
        Category.user_id == user.id,
        Category.type == category_type,
        func.lower(Category.name) == name.lower(),
        Category.is_active.is_(True),
    )
    if exclude_id is not None:
        query = query.where(Category.id != exclude_id)
    if await session.scalar(query) is not None:
        raise category_name_taken()


def _to_out(category: Category) -> CategoryOut:
    return CategoryOut(
        id=category.id,
        name=category.name,
        type=category.type,
        color=category.color,
        icon_key=category.icon_key,
        is_active=category.is_active,
    )


async def list_categories(session: AsyncSession, user: User) -> list[CategoryOut]:
    result = await session.scalars(
        select(Category)
        .where(Category.user_id == user.id, Category.is_active.is_(True))
        .order_by(Category.type, func.lower(Category.name))
    )
    return [_to_out(category) for category in result.all()]


async def create_category(
    session: AsyncSession, user: User, payload: CategoryIn
) -> CategoryOut:
    await _ensure_name_free(session, user, payload.name, payload.type)
    category = Category(
        user_id=user.id,
        name=payload.name,
        type=payload.type,
        color=payload.color,
        icon_key=payload.icon_key,
    )
    session.add(category)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise category_name_taken() from None
    await session.refresh(category)
    return _to_out(category)


async def update_category(
    session: AsyncSession, user: User, category_id: uuid.UUID, payload: CategoryUpdateIn
) -> CategoryOut:
    category = await _get_owned_category(session, user, category_id, active_only=True)
    await _ensure_name_free(
        session, user, payload.name, category.type, exclude_id=category.id
    )
    category.name = payload.name
    category.color = payload.color
    category.icon_key = payload.icon_key
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise category_name_taken() from None
    await session.refresh(category)
    return _to_out(category)


async def delete_category(
    session: AsyncSession, user: User, category_id: uuid.UUID
) -> CategoryOut | None:
    """Return the archived CategoryOut if it had history, or None when physically deleted."""
    category = await _get_owned_category(session, user, category_id)
    if await _has_history(session, category):
        category.is_active = False
        await session.commit()
        await session.refresh(category)
        return _to_out(category)
    try:
        await session.delete(category)
        await session.commit()
    except IntegrityError:
        await session.rollback()
        category = await _get_owned_category(session, user, category_id)
        if not await _has_history(session, category):
            raise
        category.is_active = False
        await session.commit()
        await session.refresh(category)
        return _to_out(category)
    return None
