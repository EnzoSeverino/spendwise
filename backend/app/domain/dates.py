"""Pure calendar and month-window helpers with zero framework dependencies."""

from calendar import monthrange
from datetime import date, datetime, timedelta, timezone

MONTH_PATTERN = r"^(19|20)\d{2}-(0[1-9]|1[0-2])$"
ARGENTINA_TZ = timezone(timedelta(hours=-3))


def argentina_today() -> date:
    """Return today's calendar date in Argentina (UTC-3, no DST)."""
    return datetime.now(ARGENTINA_TZ).date()


def month_start(month: str) -> date:
    """First calendar day of a ``YYYY-MM`` month."""
    year, month_number = split_month(month)
    return date(year, month_number, 1)


def next_month_start(month: str) -> date:
    """First day of the month after ``month`` (December rolls over)."""
    year, month_number = split_month(month)
    if month_number == 12:
        return date(year + 1, 1, 1)
    return date(year, month_number + 1, 1)


def split_month(month: str) -> tuple[int, int]:
    """``YYYY-MM`` wire key to ``(year, month)`` integers."""
    year, month_number = (int(part) for part in month.split("-"))
    return year, month_number


def join_month(year: int, month: int) -> str:
    """``(year, month)`` integers back to the ``YYYY-MM`` wire key."""
    return f"{year:04d}-{month:02d}"


def previous_month(month: str) -> str:
    """The ``YYYY-MM`` key before ``month`` (January rolls back)."""
    year, month_number = split_month(month)
    month_index = month_number - 2
    return f"{year + month_index // 12:04d}-{month_index % 12 + 1:02d}"


def evolution_months(month: str) -> list[str]:
    """The six ``YYYY-MM`` keys ending at ``month``, chronological (BR-24)."""
    year, month_number = split_month(month)
    keys: list[str] = []
    for offset in range(5, -1, -1):
        month_index = month_number - 1 - offset
        window_year = year + month_index // 12
        window_month = month_index % 12 + 1
        keys.append(f"{window_year:04d}-{window_month:02d}")
    return keys


def add_months(base_date: date, months: int) -> date:
    """Advance ``base_date`` by ``months`` calendar months, clamping the day."""
    month_index = base_date.month - 1 + months
    year = base_date.year + month_index // 12
    month = month_index % 12 + 1
    return date(year, month, min(base_date.day, monthrange(year, month)[1]))
