"""Live USD/ARS exchange rates endpoint backed by dolarapi.com with in-memory TTL cache."""

from fastapi import APIRouter, Depends

from app.core.security import get_current_user
from app.models.user import User
from app.schemas.rates import UsdRatesOut
from app.services.rates import get_usd_rates

router = APIRouter(prefix="/api/rates", tags=["rates"])


@router.get("/usd", response_model=UsdRatesOut)
async def usd_rates(_user: User = Depends(get_current_user)) -> UsdRatesOut:
    return await get_usd_rates()
