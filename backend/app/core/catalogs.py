"""Pure catalog constants for accounts and categories (design D3).

No I/O and no ORM imports: request schemas validate membership against these
catalogs and the seeding services read their row definitions from here, so the
backend keeps a single validation authority for every allowed key.
"""

import re
from dataclasses import dataclass
from decimal import Decimal

HEX_COLOR_PATTERN = r"^#[0-9A-Fa-f]{6}$"
HEX_COLOR_RE = re.compile(HEX_COLOR_PATTERN)

ACCOUNT_TYPES: tuple[str, ...] = ("cash", "bank", "wallet", "card")

GENERIC_ACCOUNT_ICON_KEYS: tuple[str, ...] = (
    "cash",
    "generic_bank",
    "generic_wallet",
    "generic_card",
)

ENTITY_ACCOUNT_ICON_KEYS: tuple[str, ...] = (
    "mercado_pago",
    "uala",
    "brubank",
    "modo",
    "lemon",
    "naranja_x",
    "banco_nacion",
    "galicia",
    "santander",
    "bbva",
    "macro",
    "icbc",
    "supervielle",
)

ACCOUNT_ICON_KEYS: tuple[str, ...] = GENERIC_ACCOUNT_ICON_KEYS + ENTITY_ACCOUNT_ICON_KEYS

CATEGORY_TYPES: tuple[str, ...] = ("expense", "income")

DEFAULT_CATEGORY_ICON_KEYS: tuple[str, ...] = (
    "utensils",
    "car",
    "home",
    "shopping_bag",
    "ticket",
    "refresh_cw",
    "heart_pulse",
    "more_horizontal",
    "banknote",
    "briefcase",
    "plus_circle",
)

CURATED_CATEGORY_ICON_KEYS: tuple[str, ...] = (
    "coffee",
    "plane",
    "graduation_cap",
    "dumbbell",
    "gift",
    "piggy_bank",
    "wrench",
    "bus",
    "train",
    "paw_print",
    "baby",
    "shirt",
    "fuel",
    "gamepad_2",
    "music",
    "book_open",
)

CATEGORY_ICON_KEYS: tuple[str, ...] = DEFAULT_CATEGORY_ICON_KEYS + CURATED_CATEGORY_ICON_KEYS


@dataclass(frozen=True)
class CategorySeed:
    """One seeded category row: name, type, icon_key, and hex color (DESIGN.md §5.4)."""

    name: str
    type: str
    icon_key: str
    color: str


@dataclass(frozen=True)
class AccountSeed:
    """One seeded account row: name, type, icon_key, and ARS initial balance."""

    name: str
    type: str
    icon_key: str
    initial_balance: Decimal


DEFAULT_CATEGORIES: tuple[CategorySeed, ...] = (
    CategorySeed("Alimentación", "expense", "utensils", "#4648D4"),
    CategorySeed("Transporte", "expense", "car", "#6B38D4"),
    CategorySeed("Vivienda y Servicios", "expense", "home", "#2F2EBE"),
    CategorySeed("Compras", "expense", "shopping_bag", "#5516BE"),
    CategorySeed("Ocio y Entretenimiento", "expense", "ticket", "#D97706"),
    CategorySeed("Suscripciones", "expense", "refresh_cw", "#464554"),
    CategorySeed("Salud", "expense", "heart_pulse", "#BA1A1A"),
    CategorySeed("Otros gastos", "expense", "more_horizontal", "#464554"),
    CategorySeed("Sueldo", "income", "banknote", "#006C49"),
    CategorySeed("Freelance / Extras", "income", "briefcase", "#00885D"),
    CategorySeed("Otros ingresos", "income", "plus_circle", "#005236"),
)

# BR-13: every registered user starts with this account.
STARTER_ACCOUNT: AccountSeed = AccountSeed("Efectivo", "cash", "cash", Decimal("0.00"))

# Design D7: the demo account's representative balances (replaces STARTER_ACCOUNT).
DEMO_ACCOUNTS: tuple[AccountSeed, ...] = (
    AccountSeed("Efectivo", "cash", "cash", Decimal("85000.00")),
    AccountSeed("Mercado Pago", "wallet", "mercado_pago", Decimal("412500.00")),
    AccountSeed("Banco Galicia", "bank", "galicia", Decimal("1075300.00")),
)
