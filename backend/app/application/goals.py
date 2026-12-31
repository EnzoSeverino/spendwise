"""Savings goals application use-cases."""

import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.dates import argentina_today
from app.domain.errors import (
    goal_amount_negative,
    goal_amount_overflow,
    goal_contribution_not_positive,
    goal_insufficient_funds,
    goal_not_found,
    goal_target_not_positive,
)
from app.infrastructure.db.models.goal import GoalContribution, SavingsGoal
from app.infrastructure.db.models.user import User
from app.presentation.schemas.goals import (
    GoalContributionIn,
    GoalContributionOut,
    GoalContributionResponse,
    GoalInput,
    GoalOut,
    GoalStatus,
)


def to_goal_out(
    goal: SavingsGoal,
    contributions_count: int,
    today: date | None = None,
) -> GoalOut:
    ref_today = today or argentina_today()
    remaining = max(Decimal("0.00"), goal.target_amount - goal.current_amount).quantize(
        Decimal("0.01")
    )
    percentage = round(float(goal.current_amount / goal.target_amount * Decimal("100")), 1)

    if goal.current_amount >= goal.target_amount:
        status: GoalStatus = "completed"
    elif goal.target_date is not None and goal.target_date < ref_today:
        status = "overdue"
    else:
        status = "in_progress"

    monthly_suggested: Decimal | None = None
    if remaining > 0 and goal.target_date is not None and goal.target_date >= ref_today:
        months_left = max(
            1,
            (goal.target_date.year - ref_today.year) * 12
            + (goal.target_date.month - ref_today.month),
        )
        monthly_suggested = (remaining / Decimal(months_left)).quantize(Decimal("0.01"))

    return GoalOut(
        id=goal.id,
        name=goal.name,
        target_amount=goal.target_amount,
        current_amount=goal.current_amount,
        remaining_amount=remaining,
        percentage=percentage,
        status=status,
        currency=goal.currency,
        target_date=goal.target_date,
        icon_key=goal.icon_key,
        color=goal.color,
        notes=goal.notes,
        monthly_suggested=monthly_suggested,
        contributions_count=contributions_count,
    )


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


async def count_goal_contributions(session: AsyncSession, goal_id: uuid.UUID) -> int:
    total = await session.scalar(
        select(func.count(GoalContribution.id)).where(GoalContribution.goal_id == goal_id)
    )
    return int(total or 0)


async def list_goals(session: AsyncSession, user_id: uuid.UUID) -> list[GoalOut]:
    goals = list(
        await session.scalars(
            select(SavingsGoal)
            .where(SavingsGoal.user_id == user_id)
            .order_by(SavingsGoal.created_at.desc())
        )
    )
    if not goals:
        return []

    goal_ids = [goal.id for goal in goals]
    rows = await session.execute(
        select(GoalContribution.goal_id, func.count(GoalContribution.id))
        .where(GoalContribution.goal_id.in_(goal_ids))
        .group_by(GoalContribution.goal_id)
    )
    counts = {goal_id: int(count) for goal_id, count in rows.all()}

    today = argentina_today()
    items = [to_goal_out(goal, counts.get(goal.id, 0), today) for goal in goals]
    items.sort(
        key=lambda item: (
            item.status == "completed",
            item.target_date is None,
            item.target_date or date.max,
        )
    )
    return items


async def create_goal(
    session: AsyncSession, user: User, payload: GoalInput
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
    return to_goal_out(goal, contributions_count=0)


async def update_goal(
    session: AsyncSession, user: User, goal_id: uuid.UUID, payload: GoalInput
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
    count = await count_goal_contributions(session, goal.id)
    return to_goal_out(goal, contributions_count=count)


async def delete_goal(session: AsyncSession, user: User, goal_id: uuid.UUID) -> None:
    goal = await _get_owned_goal(session, user, goal_id)
    await session.delete(goal)
    await session.commit()


async def list_goal_contributions(
    session: AsyncSession, user: User, goal_id: uuid.UUID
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


async def add_goal_contribution(
    session: AsyncSession, user: User, goal_id: uuid.UUID, payload: GoalContributionIn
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
        contribution_date=payload.contribution_date or argentina_today(),
        note=payload.note,
    )
    session.add(contribution)
    await session.commit()
    await session.refresh(goal)
    await session.refresh(contribution)
    count = await count_goal_contributions(session, goal.id)
    return GoalContributionResponse(
        goal=to_goal_out(goal, contributions_count=count),
        contribution=GoalContributionOut.model_validate(contribution),
    )
