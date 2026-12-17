"""Categories API (BR-04/05/12/14/15): per-user CRUD with safe deletion."""

import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import exists, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import category_name_taken, category_not_found
from app.core.security import get_current_user
from app.models.budget import Budget
from app.models.category import Category
from app.models.recurring import RecurringRule
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.category import CategoryIn, CategoryOut, CategoryUpdateIn

router = APIRouter(prefix="/api/categories", tags=["categories"])


async def _has_history(session: AsyncSession, category: Category) -> bool:
    """BR-14 seam: ask transactions and budgets before deleting.

    This helper stays the single seam for "does this category have history":
    a referenced category is archived instead of physically deleted, so past
    charts and reports keep their identity.
    """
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
        # BR-05: unknown and foreign ids share the same 404, no leak.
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
    """BR-15 pre-check for the friendly 409 (the partial index is the backstop)."""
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


@router.get("", response_model=list[CategoryOut])
async def list_categories(
    user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)
) -> list[CategoryOut]:
    result = await session.scalars(
        select(Category)
        .where(Category.user_id == user.id, Category.is_active.is_(True))
        .order_by(Category.type, func.lower(Category.name))
    )
    return [_to_out(category) for category in result.all()]


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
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
        # Race backstop: the partial unique index caught a concurrent create.
        await session.rollback()
        raise category_name_taken() from None
    await session.refresh(category)
    return _to_out(category)


@router.put("/{category_id}", response_model=CategoryOut)
async def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> CategoryOut:
    # The payload model forbids `type`: the type is fixed after creation.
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


@router.delete("/{category_id}", response_model=None)
async def delete_category(
    category_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response | CategoryOut:
    category = await _get_owned_category(session, user, category_id)
    if await _has_history(session, category):
        # BR-14 archive branch (change-03 D4 contract): 200 with the archived
        # category; the row and its history stay intact.
        category.is_active = False
        await session.commit()
        await session.refresh(category)
        return _to_out(category)
    try:
        await session.delete(category)
        await session.commit()
    except IntegrityError:
        # Concurrent movement or budget inserted between _has_history and
        # delete: fall back to BR-14 archiving instead of leaking an FK 500.
        await session.rollback()
        category = await _get_owned_category(session, user, category_id)
        if not await _has_history(session, category):
            raise
        category.is_active = False
        await session.commit()
        await session.refresh(category)
        return _to_out(category)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
