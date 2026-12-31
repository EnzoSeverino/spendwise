"""Dashboard aggregates thin HTTP router."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.application import dashboard as dashboard_service
from app.domain.dates import MONTH_PATTERN
from app.infrastructure.db.models.user import User
from app.infrastructure.db.session import get_session
from app.presentation.dependencies import get_current_user
from app.presentation.schemas.account import CurrencyCode
from app.presentation.schemas.dashboard import (
    DashboardCategoryDistributionOut,
    DashboardEvolutionOut,
    DashboardInsightsOut,
    DashboardKpisOut,
)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/kpis", response_model=DashboardKpisOut)
async def dashboard_kpis(
    month: str = Query(pattern=MONTH_PATTERN),
    currency: CurrencyCode = Query(default="ARS"),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> DashboardKpisOut:
    return await dashboard_service.kpis(session, user.id, month, currency)


@router.get("/evolution", response_model=DashboardEvolutionOut)
async def dashboard_evolution(
    month: str = Query(pattern=MONTH_PATTERN),
    currency: CurrencyCode = Query(default="ARS"),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> DashboardEvolutionOut:
    return await dashboard_service.evolution(session, user.id, month, currency)


@router.get("/expenses-by-category", response_model=DashboardCategoryDistributionOut)
async def dashboard_expenses_by_category(
    month: str = Query(pattern=MONTH_PATTERN),
    currency: CurrencyCode = Query(default="ARS"),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> DashboardCategoryDistributionOut:
    return await dashboard_service.expenses_by_category(session, user.id, month, currency)


@router.get("/insights", response_model=DashboardInsightsOut)
async def dashboard_insights(
    month: str = Query(pattern=MONTH_PATTERN),
    currency: CurrencyCode = Query(default="ARS"),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> DashboardInsightsOut:
    return await dashboard_service.insights(session, user.id, month, currency)


__all__: list[str] = ["MONTH_PATTERN", "router"]
