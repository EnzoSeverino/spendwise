"""Unit tests for the live USD exchange rates service (no DB or network required)."""

import pytest

from app.domain.errors import AppError
from app.infrastructure.external import rates_client as rates_service

SAMPLE_DOLARAPI_PAYLOAD = [
    {
        "casa": "oficial",
        "compra": 1000.0,
        "venta": 1040.0,
        "fechaActualizacion": "2026-12-17T17:00:00.000Z",
    },
    {
        "casa": "bolsa",
        "compra": 1150.0,
        "venta": 1165.5,
        "fechaActualizacion": "2026-12-17T17:00:00.000Z",
    },
    {
        "casa": "blue",
        "compra": 1180.0,
        "venta": 1200.0,
        "fechaActualizacion": "2026-12-17T17:00:00.000Z",
    },
]


async def test_get_usd_rates_parses_and_caches(monkeypatch: pytest.MonkeyPatch) -> None:
    rates_service.clear_cache()
    calls = 0

    def fake_fetch() -> list[dict[str, object]]:
        nonlocal calls
        calls += 1
        return SAMPLE_DOLARAPI_PAYLOAD

    monkeypatch.setattr(rates_service, "_fetch_dolarapi_sync", fake_fetch)

    first = await rates_service.get_usd_rates()
    second = await rates_service.get_usd_rates()

    assert calls == 1
    assert first.stale is False
    assert first.oficial is not None and first.oficial.venta == 1040.0
    assert first.mep is not None and first.mep.venta == 1165.5
    assert first.blue is not None and first.blue.venta == 1200.0
    assert second == first


async def test_get_usd_rates_returns_stale_cache_on_upstream_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    rates_service.clear_cache()
    monkeypatch.setattr(rates_service, "_fetch_dolarapi_sync", lambda: SAMPLE_DOLARAPI_PAYLOAD)
    monkeypatch.setattr(rates_service, "CACHE_TTL_SECONDS", 100.0)
    monkeypatch.setattr(rates_service.time, "monotonic", lambda: 1000.0)

    fresh = await rates_service.get_usd_rates()
    assert fresh.stale is False

    # Advance past TTL and fail upstream fetch.
    monkeypatch.setattr(rates_service.time, "monotonic", lambda: 2000.0)

    def broken_fetch() -> list[dict[str, object]]:
        raise OSError("network down")

    monkeypatch.setattr(rates_service, "_fetch_dolarapi_sync", broken_fetch)

    stale = await rates_service.get_usd_rates()
    assert stale.stale is True
    assert stale.mep is not None and stale.mep.venta == 1165.5


async def test_get_usd_rates_raises_503_without_cache(monkeypatch: pytest.MonkeyPatch) -> None:
    rates_service.clear_cache()

    def broken_fetch() -> list[dict[str, object]]:
        raise OSError("network down")

    monkeypatch.setattr(rates_service, "_fetch_dolarapi_sync", broken_fetch)

    with pytest.raises(AppError) as exc_info:
        await rates_service.get_usd_rates()
    assert exc_info.value.status_code == 503
    assert exc_info.value.code == "RATES_UNAVAILABLE"
