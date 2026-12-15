# Proposal

## Why

Change `02-auth-and-demo-account` delivered the identity layer and deliberately deferred the registration seed (BR-13): a new user today registers into an empty system with nowhere to put money and nothing to classify it with. Accounts and categories are the two entities every later change depends on — transactions (04) need an active account and an active category of matching type (BR-16), budgets (06) need expense categories (BR-19), and both dashboard KPIs and filters key off them. This change adds those two owned entities, the per-user starter data that makes registration instantly usable, and the first real app screens beyond the dashboard placeholder.

## What Changes

- Add the `accounts` and `categories` tables via a new Alembic revision `0003_accounts_and_categories`: both are strictly per-user (`user_id` FK, BR-04), with `is_active`, timestamps, and money as `NUMERIC(12, 2)` handled as `Decimal` (BR-01, `initial_balance >= 0`). Accounts carry `name`, `type` (`cash` / `bank` / `wallet` / `card`), `icon_key` validated against the allowed catalog, `initial_balance`, and `currency` (default `'ARS'`, BR-03). Categories carry `name`, `type` (`expense` / `income`, BR-12), `color`, and `icon_key`.
- Add the accounts API under `/api/accounts` (protected by the existing `get_current_user`): list with `current_balance` computed as `initial_balance + SUM(income) - SUM(expense)` (BR-08), create, full update, and delete that physically removes an unused account or archives it (`is_active = false`) once it has history (BR-10). Active account names are unique per user, case-insensitive (BR-11). Cross-user or unknown ids answer `404` without leaking (BR-05).
- Add the categories API under `/api/categories` (same protection and `404` policy): list, create, update, and delete with the same safe-deletion rule — physical when unused, archived when it has history (BR-14). Active names are unique per user **and per type** (BR-15).
- Deliver the BR-13 seed deferred from change 02: on successful registration the backend creates the 11 default categories (8 expense, 3 income, with their `DESIGN.md` colors/icons) plus the initial "Efectivo" account (`cash`, balance `$0`), so a fresh user can record a first movement without friction (US-03).
- Extend the demo seed (`get_or_create_demo_user`) idempotently: the demo user gets the default category set plus at least three representative accounts ("Efectivo", "Mercado Pago", "Banco Galicia") so the demo is explorable the moment a visitor enters (US-02; the existing read-only guard already blocks demo mutations on the new routes).
- Build the frontend slice: the authenticated app shell with persistent navigation to the five app sections (Dashboard, Transacciones, Cuentas, Presupuestos, Categorías) per `DESIGN.md` — Transacciones and Presupuestos remain placeholders for changes 04/06; the `/accounts` screen (summary cards with logo, type and computed balance, create/edit/delete flows) and the `/categories` screen (grouped by Gastos/Ingresos, create/edit/delete flows). Shared primitives arrive with them: `lucide-react` icons, local SVG assets for the 13 Argentine bank/wallet entities, and the first reusable components (`AccountBadge`, `CategoryIcon`, buttons, modal).
- Scope deferrals, recorded deliberately: the "archive instead of delete" branch of BR-10/BR-14 is implemented in the API now but only becomes exercisable with real data when transactions arrive in change 04; demo transactions and budgets grow in changes 04 and 06; `DESIGN.md` visual polish and the public landing page remain change 07, with these screens using palette basics as changes 01–02 did.

## Capabilities

### New Capabilities

- `accounts`: Per-user financial accounts/wallets — creation with type and validated `icon_key`, computed current balance, case-insensitive unique active names, safe deletion/archiving, the initial "Efectivo" account every user starts with, and the SPA screen that manages them.
- `categories`: Per-user expense/income categories — creation with type, color and icon, per-type unique active names, safe deletion/archiving, the default set seeded per user, and the SPA screen that manages them.
- `app-navigation`: The authenticated SPA's persistent navigation among the five app sections, with the active section highlighted, on desktop and small screens.

### Modified Capabilities

- `demo-account`: Adds a requirement that the demo account is pre-loaded with representative starter data — the default category set and at least three accounts with realistic ARS balances — created idempotently on first demo access.

## Impact

- **Backend** (`backend/`): no new Python dependencies (money via stdlib `Decimal`). New models `app/models/account.py` and `app/models/category.py` (SQLAlchemy 2.0 `Mapped` style, registered in `app/models/__init__.py` for Alembic autogenerate); migration `0003_accounts_and_categories` (`down_revision = '0002_users'`, hand-written `op.create_table` style with unique indexes); schemas `app/schemas/account.py`, `app/schemas/category.py` (Pydantic v2 `Field`/`Literal` conventions); routers `app/routers/accounts.py`, `app/routers/categories.py` mounted in `create_app` after `auth` (the demo read-only middleware already covers their mutations); a registration-seed service called from `app/routers/auth.py::register` before the token is issued; the demo seed extended in `app/services/demo_seed.py`; new `AppError` factories in `app/core/errors.py` for cross-user `404`s and duplicate-name `409`s; integration tests extending the live-DB fixture pattern (session-scoped `alembic upgrade head`, per-test `TRUNCATE` of `users, accounts, categories`, `httpx.ASGITransport` client).
- **Frontend** (`frontend/src/`): new dependency `lucide-react`; new `components/` layer (Sidebar/topbar shell, `AccountBadge`, `CategoryIcon`, primary button, modal, form inputs); new pages `pages/Accounts.tsx` and `pages/Categories.tsx`; new TanStack Query hooks in `src/api/`; local SVG logo assets for the 13 Argentine entities; routes gain `/accounts` and `/categories` behind the existing `RequireAuth` guard.
- **Configuration**: none — no new settings or env vars; `.env` is untouched.
- **No breaking changes**: nothing consumes `/api/accounts` or `/api/categories` yet; `/health`, `/api/auth/*` behavior and the demo guard are unchanged; the registration response envelope keeps its shape (the seed is an internal side effect).
