"""Live USD/ARS exchange rates thin HTTP router."""

from fastapi import APIRouter, Depends

from app.application.rates import get_usd_rates
from app.infrastructure.db.models.user import User
from app.presentation.dependencies import get_current_user
from app.presentation.schemas.rates import UsdRatesOut

router = APIRouter(prefix="/api/rates", tags=["rates"])


@router.get("/usd", response_model=UsdRatesOut)
async def usd_rates(_user: User = Depends(get_current_user)) -> UsdRatesOut:
    return await get_usd_rates()
