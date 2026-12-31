"""Pure unit tests for the framework-free domain layer."""

from datetime import date
from decimal import Decimal

import pytest

from app.domain.dates import (
    add_months,
    evolution_months,
    join_month,
    month_start,
    next_month_start,
    previous_month,
    split_month,
)
from app.domain.errors import AppError
from app.domain.installments import split_installment_amounts


def test_month_boundaries_and_rollover() -> None:
    assert month_start("2026-12") == date(2026, 12, 1)
    assert next_month_start("2026-12") == date(2027, 1, 1)
    assert next_month_start("2026-03") == date(2026, 4, 1)
    assert previous_month("2026-01") == "2025-12"
    assert previous_month("2026-12") == "2026-11"
    assert split_month("2026-07") == (2026, 7)
    assert join_month(2026, 7) == "2026-07"


def test_evolution_months_returns_six_chronological_keys() -> None:
    assert evolution_months("2026-03") == [
        "2025-10",
        "2025-11",
        "2025-12",
        "2026-01",
        "2026-02",
        "2026-03",
    ]


def test_add_months_clamps_end_of_month() -> None:
    assert add_months(date(2026, 1, 31), 1) == date(2026, 2, 28)
    assert add_months(date(2024, 1, 31), 1) == date(2024, 2, 29)
    assert add_months(date(2026, 11, 15), 3) == date(2027, 2, 15)


def test_split_installment_amounts_even_and_remainder() -> None:
    assert split_installment_amounts(Decimal("300.00"), 3) == [
        Decimal("100.00"),
        Decimal("100.00"),
        Decimal("100.00"),
    ]
    shares = split_installment_amounts(Decimal("100.00"), 3)
    assert shares == [Decimal("33.34"), Decimal("33.33"), Decimal("33.33")]
    assert sum(shares) == Decimal("100.00")


def test_split_installment_amounts_rejects_too_small_total() -> None:
    with pytest.raises(AppError) as exc_info:
        split_installment_amounts(Decimal("0.02"), 3)
    assert exc_info.value.code == "INSTALLMENT_AMOUNT_TOO_SMALL"
