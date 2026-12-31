import asyncio
import json
import time
import urllib.request
from datetime import datetime, timezone

from app.domain.errors import rates_unavailable
from app.presentation.schemas.rates import RateQuoteOut, UsdRatesOut

DOLARAPI_URL = "https://dolarapi.com/v1/dolares"
CACHE_TTL_SECONDS = 900.0

_cache: tuple[float, UsdRatesOut] | None = None


def clear_cache() -> None:
    """Reset the in-memory rate cache (primarily for tests)."""
    global _cache
    _cache = None


def _fetch_dolarapi_sync() -> list[dict[str, object]]:
    req = urllib.request.Request(
        DOLARAPI_URL,
        headers={
            "User-Agent": "SpendWise/2.0",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=4.0) as response:
        raw = response.read().decode("utf-8")
    data = json.loads(raw)
    if not isinstance(data, list):
        raise ValueError("Respuesta inesperada de dolarapi")
    return [item for item in data if isinstance(item, dict)]


def _parse_quote(entry: dict[str, object]) -> RateQuoteOut | None:
    compra = entry.get("compra")
    venta = entry.get("venta")
    if not isinstance(compra, (int, float)) or not isinstance(venta, (int, float)):
        return None
    if compra <= 0 or venta <= 0:
        return None
    updated = entry.get("fechaActualizacion")
    return RateQuoteOut(
        compra=float(compra),
        venta=float(venta),
        updated_at=updated if isinstance(updated, str) else None,
    )


def _parse_dolarapi(payload: list[dict[str, object]], cached_at: str) -> UsdRatesOut:
    by_casa = {item.get("casa"): item for item in payload if isinstance(item.get("casa"), str)}
    oficial = _parse_quote(by_casa["oficial"]) if "oficial" in by_casa else None
    mep = _parse_quote(by_casa["bolsa"]) if "bolsa" in by_casa else None
    blue = _parse_quote(by_casa["blue"]) if "blue" in by_casa else None
    if oficial is None and mep is None and blue is None:
        raise ValueError("Sin cotizaciones válidas en dolarapi")
    return UsdRatesOut(
        oficial=oficial,
        mep=mep,
        blue=blue,
        source="dolarapi",
        cached_at=cached_at,
        stale=False,
    )


async def get_usd_rates() -> UsdRatesOut:
    global _cache
    now = time.monotonic()
    if _cache is not None and (now - _cache[0]) < CACHE_TTL_SECONDS:
        return _cache[1]

    try:
        payload = await asyncio.to_thread(_fetch_dolarapi_sync)
        cached_at = datetime.now(timezone.utc).isoformat()
        parsed = _parse_dolarapi(payload, cached_at)
        _cache = (time.monotonic(), parsed)
        return parsed
    except Exception:
        if _cache is not None:
            return _cache[1].model_copy(update={"stale": True})
        raise rates_unavailable() from None
