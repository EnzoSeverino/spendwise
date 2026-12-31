"""Categories thin HTTP router."""

import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.application import categories as categories_service
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_session
from app.presentation.dependencies import get_current_user
from app.presentation.schemas.category import CategoryIn, CategoryOut, CategoryUpdateIn

router = APIRouter(prefix="/api/categories", tags=["categories"])


@router.get("", response_model=list[CategoryOut])
async def list_categories(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[CategoryOut]:
    return await categories_service.list_categories(session, user)


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> CategoryOut:
    return await categories_service.create_category(session, user, payload)


@router.put("/{category_id}", response_model=CategoryOut)
async def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> CategoryOut:
    return await categories_service.update_category(session, user, category_id, payload)


@router.delete("/{category_id}", response_model=None)
async def delete_category(
    category_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response | CategoryOut:
    archived = await categories_service.delete_category(session, user, category_id)
    if archived is not None:
        return archived
    return Response(status_code=status.HTTP_204_NO_CONTENT)
