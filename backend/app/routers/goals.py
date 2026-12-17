"""Savings goals API: per-user targets with deposits, withdrawals, and pace guidance."""

import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import (
    goal_amount_negative,
    goal_amount_overflow,
    goal_contribution_not_positive,
    goal_insufficient_funds,
    goal_not_found,
    goal_target_not_positive,
)
from app.core.security import get_current_user
from app.models.goal import GoalContribution, SavingsGoal
from app.models.user import User
from app.schemas.goals import (
    GoalContributionIn,
    GoalContributionOut,
    GoalContributionResponse,
    GoalInput,
    GoalOut,
)
from app.services import goals as goals_service

router = APIRouter(prefix="/api/goals", tags=["goals"])


async def _get_owned_goal(
    session: AsyncSession,
    user: User,
    goal_id: uuid.UUID,
    *,
    for_update: bool = False,
) -> SavingsGoal:
    query = select(SavingsGoal).where(
        SavingsGoal.id == goal_id, SavingsGoal.user_id == user.id
    )
    if for_update:
        query = query.with_for_update()
    goal = await session.scalar(query)
    if goal is None:
        raise goal_not_found()
    return goal


def _validate_goal_amounts(target_amount: Decimal, current_amount: Decimal) -> None:
    if target_amount <= 0:
        raise goal_target_not_positive()
    if current_amount < 0:
        raise goal_amount_negative()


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
    _validate_goal_amounts(payload.target_amount, payload.current_amount)
    goal = SavingsGoal(
        user_id=user.id,
        name=payload.name,
        target_amount=payload.target_amount,
        current_amount=payload.current_amount,
        currency=payload.currency,
        target_date=payload.target_date,
        icon_key=payload.icon_key,
        color=payload.color,
        notes=payload.notes,
    )
    session.add(goal)
    await session.commit()
    await session.refresh(goal)
    return goals_service.to_goal_out(goal, contributions_count=0)


@router.put("/{goal_id}", response_model=GoalOut)
async def update_goal(
    goal_id: uuid.UUID,
    payload: GoalInput,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> GoalOut:
    goal = await _get_owned_goal(session, user, goal_id)
    _validate_goal_amounts(payload.target_amount, payload.current_amount)
    goal.name = payload.name
    goal.target_amount = payload.target_amount
    goal.current_amount = payload.current_amount
    goal.currency = payload.currency
    goal.target_date = payload.target_date
    goal.icon_key = payload.icon_key
    goal.color = payload.color
    goal.notes = payload.notes
    await session.commit()
    await session.refresh(goal)
    count = await goals_service.count_goal_contributions(session, goal.id)
    return goals_service.to_goal_out(goal, contributions_count=count)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_goal(
    goal_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    goal = await _get_owned_goal(session, user, goal_id)
    await session.delete(goal)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{goal_id}/contributions", response_model=list[GoalContributionOut])
async def list_goal_contributions(
    goal_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[GoalContributionOut]:
    goal = await _get_owned_goal(session, user, goal_id)
    rows = await session.scalars(
        select(GoalContribution)
        .where(GoalContribution.goal_id == goal.id)
        .order_by(
            GoalContribution.contribution_date.desc(),
            GoalContribution.created_at.desc(),
        )
        .limit(50)
    )
    return [GoalContributionOut.model_validate(row) for row in rows.all()]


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
    goal = await _get_owned_goal(session, user, goal_id, for_update=True)
    if payload.amount <= 0:
        raise goal_contribution_not_positive()
    if payload.kind == "withdraw" and payload.amount > goal.current_amount:
        raise goal_insufficient_funds()

    delta = payload.amount if payload.kind == "deposit" else -payload.amount
    next_amount = (goal.current_amount + delta).quantize(Decimal("0.01"))
    if next_amount > Decimal("9999999999.99"):
        raise goal_amount_overflow()
    goal.current_amount = next_amount
    contribution = GoalContribution(
        goal_id=goal.id,
        user_id=user.id,
        kind=payload.kind,
        amount=payload.amount,
        contribution_date=payload.contribution_date or goals_service.argentina_today(),
        note=payload.note,
    )
    session.add(contribution)
    await session.commit()
    await session.refresh(goal)
    await session.refresh(contribution)
    count = await goals_service.count_goal_contributions(session, goal.id)
    return GoalContributionResponse(
        goal=goals_service.to_goal_out(goal, contributions_count=count),
        contribution=GoalContributionOut.model_validate(contribution),
    )
