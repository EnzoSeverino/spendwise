from pydantic import BaseModel


class RateQuoteOut(BaseModel):
    compra: float
    venta: float
    updated_at: str | None = None


class UsdRatesOut(BaseModel):
    oficial: RateQuoteOut | None
    mep: RateQuoteOut | None
    blue: RateQuoteOut | None
    source: str = "dolarapi"
    cached_at: str
    stale: bool = False
