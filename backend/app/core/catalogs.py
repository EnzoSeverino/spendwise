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

SUPPORTED_CURRENCIES: tuple[str, ...] = ("ARS", "USD")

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

GOAL_ICON_KEYS: frozenset[str] = frozenset(
    {
        "piggy-bank",
        "plane",
        "home",
        "car",
        "laptop",
        "graduation-cap",
        "heart-pulse",
        "shield-check",
        "gift",
        "sparkles",
    }
)

RECURRING_FREQUENCIES: frozenset[str] = frozenset(
    {"weekly", "biweekly", "monthly", "yearly"}
)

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
    """One seeded account row: name, type, icon_key, initial balance, and currency."""

    name: str
    type: str
    icon_key: str
    initial_balance: Decimal
    currency: str = "ARS"


@dataclass(frozen=True)
class DemoTransactionSeed:
    """One seeded movement (design D9): months back from today, day-of-month,
    type, ARS amount as a decimal string, and the account/category names it
    resolves against."""

    months_ago: int
    day: int
    type: str
    amount: str
    account: str
    category: str
    description: str


@dataclass(frozen=True)
class DemoBudgetSeed:
    """One seeded budget (design D6): months back from today, the category name
    it resolves against, and the ARS limit as a decimal string."""

    months_ago: int
    category: str
    limit: str


@dataclass(frozen=True)
class DemoGoalSeed:
    """One seeded savings goal for the demo account."""

    name: str
    target_amount: str
    current_amount: str
    months_ahead: int | None
    icon_key: str
    color: str
    notes: str | None


@dataclass(frozen=True)
class DemoRecurringSeed:
    """One seeded recurring rule for the demo account."""

    description: str
    type: str
    amount: str
    account: str
    category: str
    frequency: str
    days_ahead: int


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
    AccountSeed("Ahorro USD", "bank", "brubank", Decimal("1250.00"), "USD"),
)

# Design D9: deterministic multi-month history for the demo account. Dates are
# computed at seed time from today (day clamped to each month's length), so the
# catalog stores only "months ago" offsets and day-of-month hints. The current
# month (months_ago=0) carries a reduced early-month set — a partial month.
DEMO_TRANSACTIONS: tuple[DemoTransactionSeed, ...] = (
    # --- month 0: current month (partial) ---
    DemoTransactionSeed(
        0, 2, "expense", "78500.00", "Mercado Pago", "Alimentación", "Supermercado"
    ),
    DemoTransactionSeed(0, 3, "expense", "9800.00", "Efectivo", "Transporte", "SUBE"),
    DemoTransactionSeed(
        0, 5, "income", "1150000.00", "Banco Galicia", "Sueldo", "Sueldo mensual"
    ),
    DemoTransactionSeed(
        0, 8, "expense", "8400.00", "Mercado Pago", "Suscripciones", "Netflix"
    ),
    DemoTransactionSeed(0, 10, "expense", "18200.00", "Mercado Pago", "Alimentación", "Almuerzo"),
    DemoTransactionSeed(
        0, 12, "income", "245000.00", "Banco Galicia", "Freelance / Extras", "Proyecto freelance"
    ),
    DemoTransactionSeed(
        0, 4, "income", "450.00", "Ahorro USD", "Freelance / Extras", "Proyecto exterior USD"
    ),
    DemoTransactionSeed(
        0, 7, "expense", "20.00", "Ahorro USD", "Suscripciones", "Cloud hosting USD"
    ),
    # --- month 1 ---
    DemoTransactionSeed(
        1, 5, "income", "1150000.00", "Banco Galicia", "Sueldo", "Sueldo mensual"
    ),
    DemoTransactionSeed(
        1, 12, "income", "245000.00", "Banco Galicia", "Freelance / Extras", "Proyecto freelance"
    ),
    DemoTransactionSeed(
        1, 3, "expense", "82300.00", "Mercado Pago", "Alimentación", "Supermercado"
    ),
    DemoTransactionSeed(1, 10, "expense", "18400.00", "Mercado Pago", "Alimentación", "Almuerzo"),
    DemoTransactionSeed(
        1, 18, "expense", "9200.00", "Efectivo", "Alimentación", "Café de especialidad"
    ),
    DemoTransactionSeed(1, 6, "expense", "11200.00", "Efectivo", "Transporte", "SUBE"),
    DemoTransactionSeed(1, 20, "expense", "26800.00", "Banco Galicia", "Transporte", "Combustible"),
    DemoTransactionSeed(
        1, 30, "expense", "142500.00", "Banco Galicia", "Vivienda y Servicios",
        "Expensas y servicios",
    ),
    DemoTransactionSeed(
        1, 8, "expense", "8400.00", "Mercado Pago", "Suscripciones", "Netflix"
    ),
    DemoTransactionSeed(1, 15, "expense", "5200.00", "Mercado Pago", "Suscripciones", "Spotify"),
    DemoTransactionSeed(
        1, 22, "expense", "24500.00", "Mercado Pago", "Ocio y Entretenimiento", "Salida con amigos"
    ),
    DemoTransactionSeed(1, 25, "expense", "32800.00", "Banco Galicia", "Salud", "Consulta médica"),
    DemoTransactionSeed(1, 16, "expense", "68900.00", "Banco Galicia", "Compras", "Ropa"),
    # --- month 2 ---
    DemoTransactionSeed(
        2, 5, "income", "1150000.00", "Banco Galicia", "Sueldo", "Sueldo mensual"
    ),
    DemoTransactionSeed(
        2, 12, "income", "198000.00", "Mercado Pago", "Freelance / Extras", "Trabajo extra"
    ),
    DemoTransactionSeed(
        2, 3, "expense", "76800.00", "Mercado Pago", "Alimentación", "Supermercado"
    ),
    DemoTransactionSeed(2, 10, "expense", "16900.00", "Mercado Pago", "Alimentación", "Almuerzo"),
    DemoTransactionSeed(
        2, 18, "expense", "8700.00", "Efectivo", "Alimentación", "Café de especialidad"
    ),
    DemoTransactionSeed(2, 6, "expense", "10400.00", "Efectivo", "Transporte", "SUBE"),
    DemoTransactionSeed(2, 20, "expense", "31200.00", "Banco Galicia", "Transporte", "Taxi"),
    DemoTransactionSeed(
        2, 30, "expense", "138900.00", "Banco Galicia", "Vivienda y Servicios",
        "Expensas y servicios",
    ),
    DemoTransactionSeed(
        2, 8, "expense", "8400.00", "Mercado Pago", "Suscripciones", "Netflix"
    ),
    DemoTransactionSeed(2, 15, "expense", "5200.00", "Mercado Pago", "Suscripciones", "Spotify"),
    DemoTransactionSeed(
        2, 22, "expense", "19800.00", "Mercado Pago", "Ocio y Entretenimiento", "Cine"
    ),
    DemoTransactionSeed(2, 25, "expense", "15600.00", "Banco Galicia", "Salud", "Farmacia"),
    DemoTransactionSeed(2, 16, "expense", "92400.00", "Banco Galicia", "Compras", "Zapatos"),
    DemoTransactionSeed(
        2, 24, "income", "35000.00", "Efectivo", "Otros ingresos", "Venta de usados"
    ),
    # --- month 3 ---
    DemoTransactionSeed(
        3, 5, "income", "1150000.00", "Banco Galicia", "Sueldo", "Sueldo mensual"
    ),
    DemoTransactionSeed(
        3, 12, "income", "312000.00", "Banco Galicia", "Freelance / Extras", "Proyecto freelance"
    ),
    DemoTransactionSeed(
        3, 3, "expense", "71200.00", "Mercado Pago", "Alimentación", "Supermercado"
    ),
    DemoTransactionSeed(3, 10, "expense", "15800.00", "Mercado Pago", "Alimentación", "Almuerzo"),
    DemoTransactionSeed(
        3, 18, "expense", "8100.00", "Efectivo", "Alimentación", "Café de especialidad"
    ),
    DemoTransactionSeed(3, 6, "expense", "9600.00", "Efectivo", "Transporte", "SUBE"),
    DemoTransactionSeed(3, 20, "expense", "22400.00", "Banco Galicia", "Transporte", "Combustible"),
    DemoTransactionSeed(
        3, 30, "expense", "131700.00", "Banco Galicia", "Vivienda y Servicios", "Luz y gas"
    ),
    DemoTransactionSeed(
        3, 8, "expense", "7900.00", "Mercado Pago", "Suscripciones", "Netflix"
    ),
    DemoTransactionSeed(3, 15, "expense", "4900.00", "Mercado Pago", "Suscripciones", "Spotify"),
    DemoTransactionSeed(
        3, 22, "expense", "32600.00", "Mercado Pago", "Ocio y Entretenimiento", "Concierto"
    ),
    DemoTransactionSeed(3, 25, "expense", "28400.00", "Banco Galicia", "Salud", "Consulta médica"),
    DemoTransactionSeed(
        3, 16, "expense", "54300.00", "Banco Galicia", "Compras", "Regalo de cumpleaños"
    ),
    # --- month 4 ---
    DemoTransactionSeed(
        4, 5, "income", "1150000.00", "Banco Galicia", "Sueldo", "Sueldo mensual"
    ),
    DemoTransactionSeed(
        4, 12, "income", "176000.00", "Mercado Pago", "Freelance / Extras", "Clases particulares"
    ),
    DemoTransactionSeed(
        4, 3, "expense", "68400.00", "Mercado Pago", "Alimentación", "Supermercado"
    ),
    DemoTransactionSeed(4, 10, "expense", "14200.00", "Mercado Pago", "Alimentación", "Almuerzo"),
    DemoTransactionSeed(
        4, 18, "expense", "7600.00", "Efectivo", "Alimentación", "Café de especialidad"
    ),
    DemoTransactionSeed(4, 6, "expense", "8900.00", "Efectivo", "Transporte", "SUBE"),
    DemoTransactionSeed(4, 20, "expense", "24800.00", "Banco Galicia", "Transporte", "Peaje"),
    DemoTransactionSeed(
        4, 30, "expense", "127300.00", "Banco Galicia", "Vivienda y Servicios",
        "Expensas y servicios",
    ),
    DemoTransactionSeed(
        4, 8, "expense", "7400.00", "Mercado Pago", "Suscripciones", "Netflix"
    ),
    DemoTransactionSeed(4, 15, "expense", "4600.00", "Mercado Pago", "Suscripciones", "Spotify"),
    DemoTransactionSeed(
        4, 22, "expense", "21700.00", "Mercado Pago", "Ocio y Entretenimiento", "Salida con amigos"
    ),
    DemoTransactionSeed(4, 25, "expense", "45200.00", "Banco Galicia", "Salud", "Farmacia"),
    DemoTransactionSeed(4, 16, "expense", "87600.00", "Banco Galicia", "Compras", "Electrónica"),
    # --- month 5 ---
    DemoTransactionSeed(
        5, 5, "income", "1150000.00", "Banco Galicia", "Sueldo", "Sueldo mensual"
    ),
    DemoTransactionSeed(
        5, 12, "income", "228000.00", "Banco Galicia", "Freelance / Extras", "Proyecto freelance"
    ),
    DemoTransactionSeed(
        5, 3, "expense", "63900.00", "Mercado Pago", "Alimentación", "Supermercado"
    ),
    DemoTransactionSeed(5, 10, "expense", "13500.00", "Mercado Pago", "Alimentación", "Almuerzo"),
    DemoTransactionSeed(
        5, 18, "expense", "7100.00", "Efectivo", "Alimentación", "Café de especialidad"
    ),
    DemoTransactionSeed(5, 6, "expense", "8200.00", "Efectivo", "Transporte", "SUBE"),
    DemoTransactionSeed(5, 20, "expense", "21600.00", "Banco Galicia", "Transporte", "Combustible"),
    DemoTransactionSeed(
        5, 30, "expense", "121800.00", "Banco Galicia", "Vivienda y Servicios", "Luz y gas"
    ),
    DemoTransactionSeed(
        5, 8, "expense", "6900.00", "Mercado Pago", "Suscripciones", "Netflix"
    ),
    DemoTransactionSeed(5, 15, "expense", "4300.00", "Mercado Pago", "Suscripciones", "Spotify"),
    DemoTransactionSeed(
        5, 22, "expense", "26400.00", "Mercado Pago", "Ocio y Entretenimiento", "Cine"
    ),
    DemoTransactionSeed(5, 25, "expense", "19800.00", "Banco Galicia", "Salud", "Consulta médica"),
    DemoTransactionSeed(5, 16, "expense", "72300.00", "Banco Galicia", "Compras", "Ropa"),
    DemoTransactionSeed(
        5, 26, "income", "28000.00", "Efectivo", "Otros ingresos", "Venta de usados"
    ),
)

# Design D6: current-month budgets calibrated against the deterministic month-0
# spends above, so the demo shows the three alert states for every visitor
# (US-02) no matter when the demo account is first created. Only the current
# month is seeded; past months keep the honest empty state.
DEMO_BUDGETS: tuple[DemoBudgetSeed, ...] = (
    # 96.700.00 spend -> 74.4% ok
    DemoBudgetSeed(0, "Alimentación", "130000.00"),
    # 9.800.00 spend -> 81.7% warning
    DemoBudgetSeed(0, "Transporte", "12000.00"),
    # 8.400.00 spend -> 120.0% exceeded
    DemoBudgetSeed(0, "Suscripciones", "7000.00"),
)

DEMO_GOALS: tuple[DemoGoalSeed, ...] = (
    DemoGoalSeed(
        "Fondo de emergencia",
        "1500000.00",
        "1020000.00",
        4,
        "shield-check",
        "#006C49",
        "Equivalente a 3 meses de gastos fijos",
    ),
    DemoGoalSeed(
        "Viaje a Bariloche",
        "850000.00",
        "297500.00",
        6,
        "plane",
        "#4648D4",
        "Vuelos y hospedaje",
    ),
    DemoGoalSeed(
        "Notebook de trabajo",
        "950000.00",
        "950000.00",
        None,
        "laptop",
        "#6B38D4",
        "Meta completada",
    ),
)

DEMO_RECURRING_RULES: tuple[DemoRecurringSeed, ...] = (
    DemoRecurringSeed(
        "Netflix",
        "expense",
        "8400.00",
        "Mercado Pago",
        "Suscripciones",
        "monthly",
        5,
    ),
    DemoRecurringSeed(
        "Spotify",
        "expense",
        "4800.00",
        "Mercado Pago",
        "Suscripciones",
        "monthly",
        12,
    ),
    DemoRecurringSeed(
        "Alquiler",
        "expense",
        "380000.00",
        "Banco Galicia",
        "Vivienda y Servicios",
        "monthly",
        18,
    ),
)
