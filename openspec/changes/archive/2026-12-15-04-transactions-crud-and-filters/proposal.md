# Proposal

## Why

Change 03 left every user with named accounts and a category taxonomy, but the app still cannot record a single movement: `current_balances()` returns `initial_balance` untouched, the accounts and categories delete flows cannot tell an entity with history from an empty one (`_has_history` stubs), the demo account shows populated accounts and categories with nothing moving inside them, and `/transactions` renders a placeholder. Transactions are the entity the product exists for (roadmap entry 4 in `docs/product-brief.md` §6): this change delivers the income/expense CRUD with BR-16 reference validation, the filtered and paginated history US-08 demands, activates the balance (BR-08) and safe-deletion (BR-10/BR-14) seams change 03 deliberately left open, and gives the demo account the multi-month ARS history the demo experience promises (US-02, `docs/user-stories.md`).

## What Changes

- **Transaction domain**: a new `Transaction` model (table `transactions`) with a `type` of `income` or `expense`, a strictly positive `amount` stored as `NUMERIC(12, 2)` (BR-01/BR-02), `currency` defaulting to `ARS` (BR-03), a `transaction_date` of type `DATE` (BR-17), an optional `description` of at most 140 characters (BR-18), and foreign keys to the owner's `users`, `accounts`, and `categories` — created by a hand-written migration `0004_transactions` with CHECK constraints and filter-serving indexes.
- **Transactions API**: `POST`, filtered `GET` list, `PUT`, and `DELETE` under `/api/transactions`, validating BR-16 on every write (the account and the category must exist, belong to the user, and be active; the transaction's `type` must match the category's `type`), answering unknown or foreign references with `404 Not Found` (BR-05) and rule violations with `422 Unprocessable Entity`, each response carrying the account and category display objects the row needs.
- **Filtered, paginated history**: the list endpoint orders by `transaction_date DESC, created_at DESC` (BR-17) and supports combined filters — calendar month or inclusive date range, `type`, category, account, and case-insensitive description search — returning a page envelope `{items, total, page, page_size}`.
- **Balance and archive activation**: `current_balances()` becomes the BR-08 aggregation (`initial_balance` plus income minus expense per account); the accounts and categories `_has_history()` seams now query `transactions`, so deleting an entity with movements archives it — `DELETE` responds `204` for a physical delete and `200` with the archived entity otherwise (change-03 design D4), an outcome the accounts and categories screens surface as an archival notice.
- **Transactions screen**: replaces the `/transactions` placeholder with the full view of `DESIGN.md` §5.6/§5.7/§7.2 — an account summary strip, a combined filter bar (search plus `Tipo`, `Categoría`, `Cuenta`, `Mes`), the six-column table on `md+` and stacked rows on small screens, a pagination footer ("Mostrando X–Y de Z movimientos"), a `Nuevo movimiento` modal whose category selector follows the chosen type and whose account selector offers active accounts only (US-07), row edit/delete, and a new es-AR date formatter.
- **Demo transaction history**: the demo seed gains a deterministic, realistic multi-month ARS history across its three accounts and the default categories, making demo balances movement-derived and the screens explorable (US-02).
- **Scope deferrals, recorded deliberately**: dashboard aggregations and charts (change 05), budgets (change 06), CSV export, USD multi-currency (the `currency` column keeps the schema ready), time-of-day on dates (BR-17 fixes `DATE`, so dates render day-month-year without a clock), URL-synced filter state, and no new frontend dependencies (native date input; TanStack Form and Zustand stay out for now).

## Capabilities

### New Capabilities
- `transactions`: per-user income and expense movements in ARS — validated CRUD referencing the owner's active accounts and categories, the filtered and paginated history with BR-17 ordering, account balances that always derive from movements, and the transactions screen.

### Modified Capabilities
- `demo-account`: the "Demo account is pre-loaded with starter data" requirement now includes a realistic transaction history of at least four months, with each account's balance derived from its initial balance plus those movements, so the demo shows meaningful history instead of empty screens.

## Impact

- **Backend**: new `app/models/transaction.py` (plus the `app/models/__init__.py` export), `app/schemas/transaction.py`, `app/routers/transactions.py` (registered in `app/main.py`), and `app/core/errors.py` factories for the transaction rule violations; modified `app/services/balances.py` (BR-08 body swap), `app/routers/accounts.py` and `app/routers/categories.py` (`_has_history` activation and the `200`/`204` DELETE contract), `app/core/catalogs.py` and `app/services/demo_seed.py` (demo movements); new `alembic/versions/0004_transactions.py`; `tests/conftest.py` adds `transactions` to `FRESH_TABLES`; new `tests/test_transactions_api.py`.
- **Frontend**: new `src/api/transactions.ts` (introducing the codebase's first parameterized TanStack Query key) and `src/pages/Transactions.tsx`; `src/routes.tsx` swaps the placeholder; `src/lib/format.ts` gains a date helper; the account card is extracted from `Accounts.tsx` into a shared `AccountSummaryCard` component; the accounts and categories screens surface the archive outcome of deleting an entity with history.
- **Configuration**: none — no new Python or npm dependencies.
- **No breaking changes**: the table and endpoints are additive; the demo read-only middleware already covers every new route; the DELETE archive branch (`200` + entity) could never fire before transactions existed, and the physical-delete path keeps its existing `204` contract.
