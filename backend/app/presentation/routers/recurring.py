"""Recurring rules thin HTTP router."""

import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.application import recurring as recurring_service
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_session
from app.presentation.dependencies import get_current_user
from app.presentation.schemas.recurring import (
    RecurringMaterializeOut,
    RecurringRuleIn,
    RecurringRuleOut,
    RecurringRunOut,
)

router = APIRouter(prefix="/api/recurring", tags=["recurring"])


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
    return await recurring_service.create_rule(session, user, payload)


@router.put("/{rule_id}", response_model=RecurringRuleOut)
async def update_recurring_rule(
    rule_id: uuid.UUID,
    payload: RecurringRuleIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RecurringRuleOut:
    return await recurring_service.update_rule(session, user, rule_id, payload)


@router.patch("/{rule_id}/toggle", response_model=RecurringRuleOut)
async def toggle_recurring_rule(
    rule_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RecurringRuleOut:
    return await recurring_service.toggle_rule(session, user, rule_id)


@router.delete("/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_recurring_rule(
    rule_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    await recurring_service.delete_rule(session, user, rule_id)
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
    return await recurring_service.run_single_rule(session, user, rule_id)
