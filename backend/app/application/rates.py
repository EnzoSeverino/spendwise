"""USD exchange rates application use-case."""

from app.infrastructure.external import rates_client
from app.presentation.schemas.rates import UsdRatesOut


async def get_usd_rates() -> UsdRatesOut:
    return await rates_client.get_usd_rates()
