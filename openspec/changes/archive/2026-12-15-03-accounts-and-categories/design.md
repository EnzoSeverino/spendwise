# Design

## Context

Change `02-auth-and-demo-account` left: FastAPI app factory with the demo read-only middleware already short-circuiting every mutating `/api/*` call from a demo token; `get_current_user` in `app/core/security.py` as the single identity dependency; an `AppError` factory contract in `app/core/errors.py` (no `HTTPException` handler exists — new errors must be `AppError` factories); a hand-numbered Alembic chain (`0002_users` latest, `target_metadata` wired); `get_or_create_demo_user` whose docstring reserves extension by changes 03–06; and a live-DB integration-test style (session-scoped `alembic upgrade head`, per-test `TRUNCATE`, `httpx.ASGITransport`). Frontend: React 19 + TanStack Query v5 + react-router v7 + Tailwind v4 (CSS-first), a token-guarded `/dashboard` placeholder, an `apiFetch` wrapper that surfaces the backend's `{"code","message"}` envelope as `ApiError`, and no `components/` layer yet (`lucide-react` not installed). Business rules BR-01/03/04/05/08–15 and `DESIGN.md` §5.1/§5.3/§5.4 define the contract; the delta specs turn them into requirements.

## Goals / Non-Goals

**Goals:**

- Tables + API for accounts and categories that changes 04–06 extend without rework: deletion service checks transactions/budgets by seam, balance computation lives in one function per account.
- Registration that is atomic with its seed (BR-13): a user row without its starter data can never exist.
- A demo account that is populated the moment it is created (US-02 scope for this change), still fully covered by the existing read-only guard.
- Frontend foundations later screens reuse: app shell with navigation, `EntityLogo`/`AccountBadge`/`CategoryIcon` primitives, modal + form patterns, TanStack Query hooks per resource.

**Non-Goals:**

- Transactions and budgets — tables, effects on balances, the archive-on-delete branches becoming exercisable, and demo history data all arrive with changes 04/06.
- `DESIGN.md` production polish: Plus Jakarta Sans loading, brand-exact logo artwork, motion states — change 07, matching the palette-basics approach of changes 01–02.
- Pagination on accounts/categories lists (tens of rows per user at most; transactions get it in 04).
- Frontend component tests — screens are verified via the dev server, matching changes 01–02.
- Multicurrency UI — `currency` defaults to `'ARS'` and is accepted but not exposed (BR-03, v2-ready schema only).

## Decisions

**D1 — One migration `0003_accounts_and_categories`, partial unique indexes for name rules.** `accounts`: UUID PK (`gen_random_uuid()`), `user_id` FK → `users.id` (indexed; no cascade — v1 never deletes users), `name` VARCHAR(100) NOT NULL, `type` VARCHAR(10) NOT NULL with CHECK (`cash`/`bank`/`wallet`/`card`), `icon_key` VARCHAR(50) NOT NULL (catalog-validated in the app), `initial_balance` NUMERIC(12,2) NOT NULL with server default `0` (BR-01/BR-08), `currency` VARCHAR(3) NOT NULL default `'ARS'` (BR-03), `is_active` BOOLEAN NOT NULL default `true`, timestamptz `created_at`/`updated_at` (matching `0002_users` style). `categories`: same identity columns plus `type` CHECK (`expense`/`income`), `color` VARCHAR(7), `icon_key` VARCHAR(50). BR-11 and BR-15 are enforced in the database, not just the app: partial unique indexes `ON accounts (user_id, lower(name)) WHERE is_active` and `ON categories (user_id, lower(name), type) WHERE is_active` — race-safe, and archived rows never block name reuse. Hand-written `op.create_table` matching `0002_users` (explicit `sa.PrimaryKeyConstraint`, unique via `op.create_index`). Alternatives: app-only checks (race window on concurrent creates); full unique index without `WHERE is_active` (would forbid reusing an archived account's name, violating the archived-frees-name scenario).

**D2 — Money as `Decimal` everywhere, JSON amounts as strings.** Pydantic v2 input fields use `Decimal` with `Field(max_digits=12, decimal_places=2, ge=0)` for `initial_balance`; storage is `NUMERIC(12,2)`; no `float` anywhere in backend code (BR-01). The API serializes amounts as strings with two decimals (`"14950.50"`) via an explicit field serializer on the Out models — transit representation can't silently become a float64 and cents survive round-trips; the frontend parses with `Number()` only at display time. Alternatives: JSON numbers (JS parses to float64 — display-safe at this scale, but the string contract removes the ambiguity for change 04's transaction amounts and aggregations once and for all).

**D3 — Catalog constants live in the backend.** New `app/core/catalogs.py` (pure constants, no I/O): `ACCOUNT_TYPES`, `ACCOUNT_ICON_KEYS` (4 generics `cash`/`generic_bank`/`generic_wallet`/`generic_card` + 13 Argentine entities `mercado_pago`, `uala`, `brubank`, `modo`, `lemon`, `naranja_x`, `banco_nacion`, `galicia`, `santander`, `bbva`, `macro`, `icbc`, `supervielle` — BR-09), `CATEGORY_TYPES`, `CATEGORY_ICON_KEYS` (snake_case Lucide names: the 11 defaults plus a curated set — `coffee`, `plane`, `graduation_cap`, `dumbbell`, `gift`, `piggy_bank`, `wrench`, `bus`, `train`, `paw_print`, `baby`, `shirt`, `fuel`, `gamepad_2`, `music`, `book_open`), and `DEFAULT_CATEGORIES` — the 11 seeded rows (name, type, `icon_key`, `color`) taken from `DESIGN.md` §5.4 (e.g. Alimentación = `utensils`/`#4648D4`; Sueldo = `banknote`/`#006C49`; Ocio y Entretenimiento = `ticket`/`#D97706`). Request schemas validate membership via `Literal`/validators → `422 VALIDATION_ERROR`; `color` additionally matches `^#[0-9A-Fa-f]{6}$`. The frontend holds only the `icon_key → component` maps (Lucide + local SVGs), never the catalog itself — one validation authority. Alternative: frontend-owned catalog (two sources of truth drifting).

**D4 — Routers `/api/accounts` and `/api/categories`, all handlers `Depends(security.get_current_user)` + `Depends(get_session)`, every query filtered by `user.id` (BR-04).** Accounts: `GET` list (active only, ordered by name, each row with computed `current_balance`), `POST` create (`201`), `PUT /{id}` full update of name/type/`icon_key`/`initial_balance` (`200`), `DELETE /{id}` (`204 No Content` on physical delete; from change 04 on, `200 OK` with the archived account when history forces archiving — the UI distinction US-05 asks for). Categories: same shape, `PUT` rejects a type change with `422`, `DELETE` mirrors the accounts rule (transactions and budgets checks by seam). New `AppError` factories in `app/core/errors.py`: `account_not_found()` → `404 ACCOUNT_NOT_FOUND` "La cuenta no existe", `category_not_found()` → `404 CATEGORY_NOT_FOUND` "La categoría no existe" — used for both unknown and foreign ids (BR-05), `account_name_taken()` → `409 ACCOUNT_NAME_TAKEN` "Ya existe una cuenta activa con ese nombre", `category_name_taken()` → `409 CATEGORY_NAME_TAKEN` "Ya existe una categoría activa con ese nombre para ese tipo". Duplicate detection: pre-check query for the clean `409`, plus the partial unique index as the race backstop (an `IntegrityError` there maps to the same `409`, mirroring how register maps email collisions). Alternative: `HTTPException` (breaks the `{"code","message"}` contract — no handler registered for it).

**D5 — Balance computation is one seam function.** `app/services/balances.py` exposes `current_balances(session, user_id) -> dict[UUID, Decimal]`; in this change it derives from `initial_balance` only — no movements can exist yet — and change 04 replaces its body with the SQL aggregation of transactions per BR-08, without touching callers or the API contract. The list endpoint uses it, so "current balance" is always a computed value, never a stored column. Alternative: storing a running `balance` column (BR-08 explicitly forbids — desynchronizes on edits); writing the transactions join now (impossible — no table until 04).

**D6 — Registration seed is atomic with the user row.** `app/routers/auth.py::register` is restructured: `session.add(user)` → `await session.flush()` (populates the UUID from the server default) → `await seed_starter_data(session, user)` (new `app/services/user_seed.py`, adds the 11 `DEFAULT_CATEGORIES` rows + the "Efectivo" account, `cash`/`icon_key cash`/`0.00` per BR-13) → one `await session.commit()`. The email `IntegrityError` path is unchanged (`409`, nothing persisted — a user can never exist half-seeded). The token is issued after the single commit. Alternative: a second commit after registration (a failure window leaves a bare user; D6 closes it).

**D7 — Demo seed extends on the create path only.** `get_or_create_demo_user` gains, inside the create branch after the user flush: `seed_starter_data` (so the demo owns the default categories too) plus `DEMO_ACCOUNTS` — Efectivo `cash` `$85.000,00`, Mercado Pago `wallet`/`mercado_pago` `$412.500,00`, Banco Galicia `bank`/`galicia` `$1.075.300,00` — all in one transaction with the user row, keeping the function idempotent by construction (the SELECT-first guard already returns early on an existing demo row). A demo row created by a change-02 database is not retro-seeded — dev databases are disposable and the README cold start recreates them; noted as a known trade-off, not a migration.

**D8 — Frontend: nested routes under an `AppLayout`, primitives first.** `routes.tsx` restructures protected routes as one parent `<Route element={<RequireAuth><AppLayout /></RequireAuth>}>` with `<Outlet/>` children: `/dashboard` (existing placeholder moves inside), `/accounts`, `/categories` (new), `/transactions` and `/budgets` (single shared "llega en un próximo cambio" placeholder) — the five sections of `DESIGN.md` §5.1. New `components/`: `AppLayout` (desktop `Sidebar` `w-60` fixed, `<lg` topbar + overlay drawer per §7.2, active item via `NavLink`), `EntityLogo` (maps the 17 account `icon_key`s to local SVGs / Lucide), `AccountBadge`, `CategoryIcon` (soft tint background from the category `color`, per §5.4), a small `Modal`, and the shared input/button styles extracted from the auth pages. `src/api/accounts.ts` + `categories.ts` define the Out types and TanStack Query hooks (list via `useQuery`, mutations invalidate the resource key). Demo users (`user.is_demo`) get list-only screens: mutation entry points are hidden; the backend guard remains the real enforcement (BR-07). Balances render through a `formatARS` helper (`Intl.NumberFormat('es-AR')`, 0 fraction digits when integral else 2, `tabular-nums`). Styling: inline Tailwind with `DESIGN.md` hex tokens, matching the existing pages; fonts stay Inter-only until 07. `lucide-react` joins `package.json`.

**D9 — Entity logos ship as simplified brand marks.** The 13 Argentine SVGs are authored as simplified, brand-colored rounded marks (solid brand color + monogram/iso glyph) stored in `frontend/src/assets/logos/` and imported per key. They are recognizable at 14–36px (badge/summary sizes from §5.3) without tracing official trademark artwork; exact-replica sourcing is deferred to the deploy-polish change. Alternative now: embedding remote logo CDNs (BR-09 forbids external URLs; also fragile offline).

**D10 — Shared `tests/conftest.py` for the integration fixtures.** The change adds `test_accounts_api.py`, `test_categories_api.py`, and seed assertions inside `test_auth_api.py` — four files that would each duplicate the ~40-line migration/truncate/client fixtures. A new `backend/tests/conftest.py` owns: session-scoped autouse `alembic upgrade head`, per-test autouse `TRUNCATE TABLE users, accounts, categories` (FKs satisfied by truncating all three together), and the `httpx.AsyncClient` fixture; existing files drop their local copies (behavior identical, `asyncio_mode = "auto"` unchanged). Seed coverage: register → SQL-count proves 11 categories (8/3) + one "Efectivo" `cash` account per user; demo → 3 accounts + 11 categories, second demo call creates nothing. API coverage follows the spec scenarios: foreign-id `404`, create `201`/`422` (bad type/`icon_key`), duplicate `409` case-insensitive, cross-type name allowed, type-change `422`, delete `204`, archived-excluded listing (archived state set via direct SQL — the only way to produce it before transactions exist).

## File Structure (target)

```
backend/
  alembic/versions/0003_accounts_and_categories.py
  app/
    core/
      catalogs.py     # types, icon_key catalogs, DEFAULT_CATEGORIES, DEMO_ACCOUNTS inputs
      errors.py       # + account/category 404s and 409s
    models/
      __init__.py     # + Account, Category re-exports
      account.py
      category.py
    schemas/
      account.py      # AccountIn, AccountUpdateIn, AccountOut (amounts as strings)
      category.py     # CategoryIn, CategoryUpdateIn, CategoryOut
    services/
      balances.py     # current_balances() seam
      user_seed.py    # seed_starter_data()
      demo_seed.py    # extended with accounts + categories on create path
    routers/
      accounts.py     # GET, POST, PUT, DELETE /api/accounts
      categories.py   # GET, POST, PUT, DELETE /api/categories
      auth.py         # register: flush → seed → single commit
    main.py           # + accounts.router, categories.router
  tests/
    conftest.py       # shared migrations/truncate/client fixtures
    test_auth_api.py  # + registration seed assertions (uses conftest)
    test_accounts_api.py
    test_categories_api.py
frontend/src/
  components/
    AppLayout.tsx     # Sidebar + topbar/drawer + Outlet
    EntityLogo.tsx    # icon_key → local SVG / Lucide
    AccountBadge.tsx
    CategoryIcon.tsx
    Modal.tsx
  assets/logos/       # 13 simplified entity SVG marks
  api/
    accounts.ts       # types + list/create/update/delete hooks
    categories.ts
  lib/format.ts       # formatARS
  pages/
    Accounts.tsx
    Categories.tsx
    SectionPlaceholder.tsx   # shared by /transactions, /budgets
    DashboardPlaceholder.tsx  # moves under AppLayout
  routes.tsx          # nested protected routes
```

## Risks / Trade-offs

- [Archive-on-delete branch is not exercisable until change 04] → the service implements the full branch structure behind `has_history` seams and the spec scenario stays as the contract; integration tests cover the physical-delete branch and the archived-excluded listing (archived state produced via direct SQL). Change 04's tests close the loop.
- [A demo database created under change 02 won't have demo accounts] → accepted: dev databases are disposable, the README cold start re-runs migrations on a fresh volume, and the demo row is only created lazily in the first place.
- [Amounts as JSON strings surprise JS consumers] → `Number()` at the display edge only; the frontend never does arithmetic on money (the backend is the calculation authority per BR-01), and `formatARS` parses defensively.
- [Case-insensitive uniqueness relies on `lower(name)` partial indexes] → Postgres-native, no citext extension; app-level pre-checks give friendly `409`s before the index ever fires.
- [13 hand-authored SVG marks are not brand-exact] → recognizable at rendered sizes and license-safe; exact artwork is an explicit change-07 concern with the component map already isolating the swap.
- [Registration now does 12 inserts, not 1] → one round of batched adds in a single transaction; negligible at this scale, and atomicity buys BR-13 correctness.

## Migration Plan

Additive: `uv run alembic upgrade head` applies `0003_accounts_and_categories` (rollback: `alembic downgrade -1` drops both tables and their indexes cleanly). No existing table or route changes shape; `/health` and `/api/auth/*` keep their contracts (register's atomic seed is internal). Frontend cutover is a route restructure — the guard behavior for anonymous visitors is unchanged. Full rollback is `git revert` plus `alembic downgrade -1`; existing user rows simply lose nothing (the seed applies to new registrations only, matching BR-13's "al registrarse").
