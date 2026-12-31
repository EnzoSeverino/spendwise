"""Savings goals thin HTTP router."""

import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.application import goals as goals_service
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_session
from app.presentation.dependencies import get_current_user
from app.presentation.schemas.goals import (
    GoalContributionIn,
    GoalContributionOut,
    GoalContributionResponse,
    GoalInput,
    GoalOut,
)

router = APIRouter(prefix="/api/goals", tags=["goals"])


@router.get("", response_model=list[GoalOut])
async def list_goals(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[GoalOut]:
    return await goals_service.list_goals(session, user.id)


@router.post("", response_model=GoalOut, status_code=status.HTTP_201_CREATED)
async def create_goal(
    payload: GoalInput,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> GoalOut:
    return await goals_service.create_goal(session, user, payload)


@router.put("/{goal_id}", response_model=GoalOut)
async def update_goal(
    goal_id: uuid.UUID,
    payload: GoalInput,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> GoalOut:
    return await goals_service.update_goal(session, user, goal_id, payload)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_goal(
    goal_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    await goals_service.delete_goal(session, user, goal_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{goal_id}/contributions", response_model=list[GoalContributionOut])
async def list_goal_contributions(
    goal_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[GoalContributionOut]:
    return await goals_service.list_goal_contributions(session, user, goal_id)


@router.post(
    "/{goal_id}/contributions",
    response_model=GoalContributionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_goal_contribution(
    goal_id: uuid.UUID,
    payload: GoalContributionIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> GoalContributionResponse:
    return await goals_service.add_goal_contribution(session, user, goal_id, payload)
