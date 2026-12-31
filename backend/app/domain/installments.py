"""Pure installment amount splitting rules."""

from decimal import ROUND_DOWN, Decimal

from app.domain.errors import installment_amount_too_small


def split_installment_amounts(total: Decimal, count: int) -> list[Decimal]:
    """Split ``total`` into ``count`` monthly shares, adding rounding remainder to the first."""
    base_share = (total / Decimal(count)).quantize(Decimal("0.01"), rounding=ROUND_DOWN)
    if base_share <= 0:
        raise installment_amount_too_small()
    remainder = (total - base_share * count).quantize(Decimal("0.01"))
    return [base_share + remainder, *[base_share] * (count - 1)]
