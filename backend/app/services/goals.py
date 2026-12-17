import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.goal import GoalContribution, SavingsGoal
from app.schemas.goals import GoalOut, GoalStatus

ARGENTINA_TZ = timezone(timedelta(hours=-3))


def argentina_today() -> date:
    """Return today's calendar date in Argentina (UTC-3, no DST)."""
    return datetime.now(ARGENTINA_TZ).date()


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
