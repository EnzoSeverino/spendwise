# Design

## Context

- Changes 01–05 shipped the full ledger, filters, and the dashboard; `/budgets` still renders `SectionPlaceholder`, and three seams are deliberately documented in code waiting for this change: `routers/categories.py::_has_history` ("change 06 joins the budgets check here"), `services/demo_seed.py` ("Budgets still pend for change 06"), and change-05 design D11's reserved dashboard row ("when change 06 lands its budgets panel, that row becomes the §7.2 two-column split").
- Reusable seams: the month grammar `^\d{4}-(0[1-9]|1[0-2])$` and window predicate (`>= month_start AND < next_month_start`); the `ix_transactions_user_date` index; `@field_serializer` two-decimal-string amounts; the per-router `_get_owned_<entity>` helper and `AppError` envelope with `409 CONFLICT` precedent (accounts/categories); the `demo_read_only_guard` middleware, which passes every GET and blocks only mutations; the `Modal`, `MonthSelector`, `CategoryIcon`, `errorMessage`, and `formatARS` frontend building blocks; `lib/months.ts`.
- **Data-contract rule (binding, from `openspec/config.yaml`)**: public TS interfaces mirror the backend JSON with snake_case keys, converting amounts from decimal strings to numbers only; payload types stay snake_case with amounts as strings (`TransactionInput.amount: string` is the precedent). No camelCase data contracts.
- Semantics are pre-fixed by docs: BR-19/20/21 (validation, uniqueness, progress and states), BR-01/02/03 (money precision, positivity, ARS), BR-04/05 (isolation), BR-14 (budget-aware category deletion — **already specified** in the main categories spec, only the implementation gap remains), US-10/US-02/US-07, DESIGN.md §5.5 (`BudgetProgressBar`), §2.5 (amber/red tokens), §3.3 (ARS formatting, `tabular-nums`), §7.2 (two-column bottom row). Reference render: `docs/references/stitch-dashboard.png`.
- Naming clash in docs: BR-01 writes `budget_limit`, BR-21 writes `limit_amount` twice in its operative formula. This change standardizes on **`limit_amount`** (parallels `amount`/`initial_balance`); BR-01's mention is treated as prose.
- Alembic head today is `0004_transactions`; migrations are hand-written op-style with explicit CHECKs and indexes. House update verb is `PUT /{id}` (accounts, categories, transactions).

## Goals / Non-Goals

**Goals:**

- Owner-scoped monthly budget CRUD with house error codes: `422` for income/inactive/non-positive/malformed, `404` for unknown-or-foreign ids, `409` for BR-20 duplicates.
- Live BR-21 progress on every read — `spent_amount`, one-decimal `percentage`, and `ok`/`warning`/`exceeded` — never stored, so movement edits can't desync it.
- The budgets screen and `BudgetProgressBar` faithful to DESIGN.md §5.5, plus the dashboard alerts panel claiming the reserved two-column row.
- A demo seed showing all three alert states on the current month, idempotent, calibrated against the deterministic month-0 seeds.
- US-07 coherence: saving a movement refreshes every presented budget progress.

**Non-Goals:**

- Email/push/browser notifications — the brief's "alertas proactivas" is the in-app 80%/100% reactive feedback; no delivery channel in v1.
- Future-month budgeting UI — the API accepts any valid `YYYY-MM`, but the house `MonthSelector` (last twelve months, never future) stays the only month entry point.
- Default budgets for new users — BR-13 seeds categories plus "Efectivo" only; the budgets empty state covers new users.
- Copying budgets between months, shared budgets across users (roadmap v2+).
- A frontend test harness — still a recorded house non-goal from change 04.
- Landing-page budget showcase (DESIGN.md §6.1's floating alert card) — change 07.

## Decisions

**D1 — `budgets` table with `year`/`month` integers, `limit_amount`, and the BR-20 unique constraint.**
`backend/app/models/budget.py` mirrors the house modeling: uuid PK (`gen_random_uuid()`), `user_id`/`category_id` FKs, `year: int`, `month: int` (CHECK `BETWEEN 1 AND 12`), `limit_amount Numeric(12, 2)` with a `> 0` CHECK (BR-01/02), `currency String(3)` `server_default "ARS"` (BR-03), `created_at`/`updated_at` — no ORM relationships, queries are explicit `select()` + joins. The BR-20 rule becomes a unique constraint on `(user_id, category_id, year, month)` plus an `ix_budgets_user_period` index on `(user_id, year, month)` for the month-scoped listing.
*Alternatives rejected:* a `period DATE` column (maps worse to BR-20's tuple and to month validation); a `period "YYYY-MM"` string column (stringly-typed, awkward checks); skipping the listing index (the unique constraint's `(user_id, category_id, …)` prefix serves the uniqueness test, not the (user, month) scan).

**D2 — Wire contract: month as `YYYY-MM` string both ways, category embedded, amounts as two-decimal strings, one-decimal percentage.**
`BudgetOut { id, month, category: { id, name, color, icon_key, is_active }, limit_amount, spent_amount, percentage, status, currency }` and `BudgetInput { category_id, month, limit_amount }` (limit as a decimal string, `TransactionInput` precedent). The `month` string follows the house grammar and is split to `year`/`month` internally; the output reassembles it so the frontend's `currentMonth()`/`monthOptions()` grammar round-trips untouched. The category embeds like `TransactionOut`'s account/category objects, plus `is_active` — the categories list endpoint returns only active categories, so it cannot supply the archived-category flag the listing spec requires. Amounts serialize via `@field_serializer`; `percentage` is a JSON number rounded to one decimal (BR-21 explicitly — unlike the dashboard's display-only two-decimal percentages); `status` is `ok` | `warning` | `exceeded`.
*Alternatives rejected:* `year`/`month` ints on the wire (two fields to recombine everywhere); omitting `is_active` (screen cannot badge archived-category rows); `status` computed client-side (duplicates BR-21 thresholds in a second language, no single source of truth).

**D3 — Progress lives in a new `services/budgets.py`; spent sums are batched per month and never stored.**
For a (user, month): fetch the budgets, then one grouped `func.sum` over `transactions` filtered by `type == "expense"`, `category_id IN (budget categories)`, and the month-window predicate — riding `ix_transactions_user_date` exactly like the dashboard service. Python stitches sums onto budgets (missing sums become `Decimal("0.00")`), computes `percentage = round(spent / limit * 100, 1)`, and derives the state **from the rounded percentage** so the displayed number and its color can never disagree. Never stored — the BR-08 philosophy: movement edits, deletes, and backdated rows are always reflected on the next read.
*Alternatives rejected:* a stored `spent_amount` column (desyncs on every movement edit, the exact failure BR-08 exists to avoid); per-budget sum queries (N queries per list); client-side summation over fetched movements (ships the whole month's ledger for no benefit).

**D4 — Router: four endpoints under `/api/budgets`, `PUT` for edits, house validation order, `IntegrityError` mapped to `409`.**
`GET /api/budgets?month=YYYY-MM` (required, regex-validated → house `422 VALIDATION_ERROR`), `POST ""` → `201`, `PUT /{budget_id}` → `BudgetOut`, `DELETE /{budget_id}` → `204`. Ownership via a `_get_owned_budget` helper (unknown and foreign ids share one `404`, BR-05). Create and update share `BudgetInput` and the transactions validation order (BR-16): owned category (`404`) → active (`422`) → type `expense` (`422`, BR-19) → positive limit (`422`, BR-02) → duplicate (`409`, BR-20); on update, category/month must equal the stored budget or the request is rejected with `422` — the direct parallel to categories rejecting type changes. The list is ordered `percentage DESC, category name ASC` (ties deterministic), so the dashboard panel's exceeded-first ordering comes free. A concurrent duplicate insert that slips past the service check surfaces as `409` via an `IntegrityError` catch rather than a `500`.
*Alternatives rejected:* `PATCH` (house verb is `PUT`); an optional month on the list (no consumer needs cross-month lists; mirrors the dashboard's required month); silently ignoring identity fields on update (a silent no-op hides user intent; the explicit `422` matches the categories precedent); status computed only after a fresh aggregate (no caching layer exists — every read computes).

**D5 — Alembic `0005_budgets`, hand-written op-style; conftest gains the table.**
`create_table budgets` with both FKs, the `month` and `limit_amount` CHECKs, the BR-20 unique constraint, and the listing index; `down_revision = "0004_transactions"`. `tests/conftest.py` `FRESH_TABLES` adds `budgets` so per-test truncation stays complete.
*Alternatives rejected:* relying on the unique index alone for listing lookups (wrong leading column); `server_default` on `year`/`month` (no meaningful default exists — both are always supplied).

**D6 — Demo seed: `DEMO_BUDGETS` calibrated against the deterministic month-0 seeds.**
`core/catalogs.py` gains `DemoBudgetSeed(months_ago, category, limit)` mirroring `DemoTransactionSeed`, and `demo_seed.py` seeds budgets in the same creation-only path (so the existing SELECT-first idempotency covers them). Calibration against the fixed current-month expense sums — Alimentación `$96.700` → limit `$130.000` = `74.4%` `ok`; Transporte `$9.800` → limit `$12.000` = `81.7%` `warning`; Suscripciones `$8.400` → limit `$7.000` = `120.0%` `exceeded` — so US-02's three states hold for every visitor no matter when the demo account is first created. Only the current month is seeded; past months keep the honest empty state.
*Alternatives rejected:* limits computed as multipliers at seed time (indirection over fixed data); seeding all six months (calibration churn, no product requirement); post-hoc budget creation on every demo login (violates the never-duplicate rule).

**D7 — Category deletion closes the BR-14 seam; no spec delta.**
`_has_history` gains a budgets-existence check: a category with any budget archives instead of deleting, exactly as the main categories spec already states ("no transaction **or budget** history"). The archived category's budgets stay listed with live progress (covered by the listing spec's archived-category scenario). The `Categories.tsx` copy already says "ni presupuestos" — no UI change needed.
*Alternatives rejected:* cascade-deleting budgets (destroys user data and violates the spec's archive-instead rule); a spec delta for categories (the requirement already reads correctly — only the implementation gap closes).

**D8 — Frontend module `src/api/budgets.ts` mirrors the contract; hooks and keys.**
Private `*Payload` interfaces (snake_case, amounts as strings) → public `Budget` interface with the same snake_case keys and `Number()`-converted amounts via a `toBudget` mapper (the binding `config.yaml` rule). `useBudgets(month)` with key `['budgets', month]`; `useCreateBudget`/`useUpdateBudget`/`useDeleteBudget` invalidating the `['budgets']` prefix (covers all months, the accounts-key granularity). `BudgetInput { category_id, month, limit_amount: string }`.
*Alternatives rejected:* camelCase public types (forbidden); granular per-month mutation keys (the prefix is the house granularity); a bespoke fetch path outside `apiFetch` (loses auth header and `ApiError`).

**D9 — Transaction mutations invalidate `['budgets']`; budget mutations don't touch `['dashboard']`.**
The three transaction mutation hooks add `['budgets']` alongside `ACCOUNTS_KEY`/`['transactions']`/`['dashboard']` (US-07) — the budgets screen and the dashboard panel both ride the `['budgets']` key, so one invalidation refreshes both. Budget mutations invalidate only `['budgets']`: the dashboard's KPIs and charts never read budget data, and its alerts panel fetches under the budgets key.
*Alternatives rejected:* a dashboard-panel-specific key (same query under two keys, double invalidation bookkeeping); relying on unmount-refetch timing (fragile if composition changes).

**D10 — `BudgetProgressBar` per DESIGN.md §5.5, pure presentational, shared by both surfaces.**
One component: top row `CategoryIcon` square `32×32 rounded-lg` + category name (`Inter 14px semibold #171B26 min-w-0 truncate`) + optional alert pill (`shrink-0 rounded-full`: `≥80` `bg-[#FEF3C7] text-[#92400E]` e.g. "85% alcanzado"; `≥100` `bg-[#FFDAD6] text-[#93000A]` "Excedido") + right-aligned `Inter 13px tabular-nums whitespace-nowrap shrink-0` `$ gastado</strong> / $ límite`; progress track `w-full h-2 rounded-full bg-[#EBEDFC] overflow-hidden`, fill `h-full rounded-full transition-all duration-300` with width `Math.min(percentage, 100)%` and color `#4648D4` / `#F59E0B` / `#BA1A1A` by state; spent-amount and icon tints per the §5.5 threshold table. Props are the wire `Budget`'s pieces; no fetching, no month state. The amber scale is mandatory — never the violet Stitch used (§2.5 calibration note).
*Alternatives rejected:* separate dashboard/screen variants (one spec'd anatomy); a native `<progress>` element (loses the transition and token fidelity); CSS-only widths without `min(percentage, 100)` clamping (overflow past 100%).

**D11 — Budgets screen: house page composition, one month selector, modal form.**
`src/pages/Budgets.tsx`: header (`headline-lg` "Presupuestos" + subtitle, `MonthSelector` defaulting to `currentMonth()`) + `Nuevo presupuesto` primary button (house button style, `Plus` icon); body a white panel with `divide-y` `BudgetProgressBar` rows and per-row `Pencil`/`Trash2` icon buttons (the `TransactionRow` action pattern). The create/edit form lives in the house `Modal` with controlled inputs: category select fed by `useCategories` filtered to active `expense`; the month shown as a static label carrying the screen's selected month — the screen's selector stays the single source of month truth; `ARS $`-prefixed limit input with a client-side positivity check; inline `role="alert"` errors plus `errorMessage()` surfacing `409`/`422`/`DEMO_READ_ONLY`. Deletion confirms per the house confirm pattern. A month without budgets renders the friendly empty state. Demo visitors keep the full read-only experience: controls visible, mutations blocked by the middleware, the error surfaced on the form — exactly how the existing screens behave in demo mode.
*Alternatives rejected:* a month select inside the modal (two selectors fighting over one intent); hiding CRUD controls in demo mode (diverges from every existing screen's behavior); a table layout (§5.5 is a row anatomy, not a 6-column table).

**D12 — Dashboard: `BudgetAlertsPanel` claims the reserved row; the panel follows the month selector.**
`src/components/BudgetAlertsPanel.tsx` — title "Presupuestos y Alertas" (the §7.2 row name) — fetches `useBudgets(month)` and renders only `warning`/`exceeded` rows as `BudgetProgressBar`s (exceeded first via the endpoint's ordering); an all-clear state with a link to `/budgets` when none alert; house loading and `role="alert"` error states. `Dashboard.tsx` turns the full-width `LatestTransactions` row into `lg:grid-cols-2`, stacking below `lg` (§7.2). US-10's "del mes actual" describes the default view — the panel follows the dashboard's selector so every panel shares one month context; recorded as this change's resolution of that doc's silence about non-default months.
*Alternatives rejected:* pinning the panel to the current calendar month (incoherent with the selector-driven dashboard); showing all budgets including `ok` rows (US-10 lists the alerting ones; the all-clear state owns the healthy case); a dedicated alerts endpoint (the list endpoint already carries state and ordering — filter client-side).

**D13 — Route swap and placeholder removal.**
`routes.tsx`: `/budgets` → `<Budgets />`; `SectionPlaceholder.tsx` is deleted — its only consumer is this route (verified by grep), mirroring change 05's `DashboardPlaceholder` deletion. The sidebar/topbar already navigate to `/budgets` (app-navigation spec unchanged).
*Alternatives rejected:* keeping the placeholder file (dead code, no remaining consumer); renaming the route (breaks the already-specified `/budgets` destination).

**D14 — Tests: `test_budgets_api.py` on the Compose-PostgreSQL conftest, plus three touched files.**
Banner sections mirroring the house style: ownership (`401`, cross-user `404`, own-only listing); creation rules (BR-19 income `422`, archived category `422`, foreign category `404`, non-positive limit `422`, BR-20 duplicate `409`, same category in another month `201`); editing (limit ok, non-positive `422`, identity change `422`); deletion (`204` + gone); progress (cross-account sum, `ok`/`warning`/`exceeded` boundaries including the `79.96 → 80.0` rounding promotion, zero spending, live recompute after movement edit/delete via `_insert_movement`); listing (percentage-descending order, empty month, archived-category budget present, malformed month `422`); demo (GET lists the three states on the current month; mutations → `403 DEMO_READ_ONLY`). `test_categories_api.py` gains the category-with-only-a-budget archive test (BR-14); `test_auth_api.py`'s demo-seed test gains the budget idempotency assertion. A `_insert_budget` direct-SQL helper mirrors `_insert_movement` where the API isn't the subject under test.
*Alternatives rejected:* SQLite unit tests (house tests run on real PostgreSQL via Compose); testing state thresholds only through the demo seed (fixed seeds can't cover the boundaries).

## File Structure (target)

```
backend/alembic/versions/0005_budgets.py         # NEW — table, CHECKs, unique, indexes (D5)
backend/app/models/budget.py                     # NEW — Budget model (D1)
backend/app/models/__init__.py                  # MOD — import Budget for Base.metadata
backend/app/schemas/budgets.py                  # NEW — BudgetOut / BudgetInput (D2)
backend/app/services/budgets.py                 # NEW — month progress computation (D3)
backend/app/routers/budgets.py                  # NEW — CRUD endpoints (D4)
backend/app/routers/categories.py               # MOD — _has_history gains budgets check (D7)
backend/app/core/catalogs.py                     # MOD — DemoBudgetSeed + DEMO_BUDGETS (D6)
backend/app/services/demo_seed.py               # MOD — seed demo budgets (D6)
backend/app/main.py                             # MOD — register the budgets router
backend/tests/conftest.py                       # MOD — FRESH_TABLES gains budgets (D5)
backend/tests/test_budgets_api.py               # NEW — endpoint coverage (D14)
backend/tests/test_categories_api.py            # MOD — budget-history archive test (D7, D14)
backend/tests/test_auth_api.py                  # MOD — demo budget idempotency (D6, D14)

frontend/src/api/budgets.ts                     # NEW — module, mappers, hooks (D8)
frontend/src/api/transactions.ts                # MOD — mutations invalidate ['budgets'] (D9)
frontend/src/components/BudgetProgressBar.tsx   # NEW — DESIGN.md §5.5 (D10)
frontend/src/components/BudgetAlertsPanel.tsx   # NEW — dashboard panel (D12)
frontend/src/components/BudgetFormModal.tsx     # NEW — create/edit form (D11)
frontend/src/pages/Budgets.tsx                  # NEW — the screen (D11)
frontend/src/pages/Dashboard.tsx                # MOD — lg:grid-cols-2 bottom row (D12)
frontend/src/pages/SectionPlaceholder.tsx       # DEL — sole consumer replaced (D13)
frontend/src/routes.tsx                         # MOD — /budgets → Budgets (D13)
```

## Risks / Trade-offs

- [Rounding promotion at the boundary (`79.96%` displays and alerts as `80.0` warning)] → deliberate BR-21 reading: the state derives from the rounded percentage, so the shown number and its color never disagree; an explicit boundary test pins it.
- [Concurrent duplicate creation slipping past the service check] → the BR-20 unique constraint is the backstop and `IntegrityError` maps to the same friendly `409` (D4).
- [Demo calibration depends on the deterministic month-0 seeds] → any future edit to `DEMO_TRANSACTIONS` must preserve the three states; the demo listing test asserts the states, so drift fails the suite.
- [The `is_active` flag extends the embedded category beyond the `TransactionOut` precedent] → justified by the archived-category listing scenario; nothing else consumes it until the screen badges the row.
- [Three change-04/05 files get touched (`transactions.ts`, `Dashboard.tsx`, `routes.tsx`)] → mechanical edits with no intended behavior change beyond the spec'd additions, verified by `pnpm build`, `pnpm lint`, and a manual pass on both screens.
- [Deleting `SectionPlaceholder.tsx` touches a shared file] → verified sole consumer by grep; the build fails loudly if any import survives.
- [List cost grows with budgets per month] → bounded by the number of expense categories at personal-finance scale; a single-digit-millisecond indexed query.

## Migration Plan

1. Backend first: model + `models/__init__` import, `0005_budgets` migration (`alembic upgrade head` against the Compose PostgreSQL), conftest `FRESH_TABLES`; then schemas → service → router → registration; the categories BR-14 seam; `DEMO_BUDGETS` + seed; then `backend/tests/test_budgets_api.py` and the two test extensions — `uv run ruff check app` and `uv run pytest -q` green.
2. Frontend: `api/budgets.ts` + the transactions invalidation line; `BudgetProgressBar` → `BudgetAlertsPanel` → `BudgetFormModal`; `Budgets.tsx` + route swap + placeholder deletion; the `Dashboard.tsx` two-column row.
3. Verification: `pnpm build`, `pnpm lint`, then both dev servers — demo pass (dashboard panel shows the seeded warning/exceeded rows on the current month, `/budgets` lists the three states with semantic bars, month switching works, demo mutations surface the read-only error) and a fresh-user pass (empty state, create/edit/delete, progress refresh after saving a movement from the Transactions screen, US-07).
4. Rollback: revert the route swap and router registration, then `alembic downgrade 0004_transactions` — the dropped table holds only user-created limits, acceptable to lose on an explicit rollback; existing endpoints and screens are untouched.
