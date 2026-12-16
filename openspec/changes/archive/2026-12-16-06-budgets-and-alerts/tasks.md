# Tasks

## 1. Budget model and migration

- [x] 1.1 Create `backend/app/models/budget.py` per D1: uuid PK, `user_id`/`category_id` FKs, `year` and `month` integers, `limit_amount Numeric(12, 2)`, `currency` defaulting to `'ARS'` (BR-01/02/03), timestamps, no ORM relationships — and import `Budget` in `backend/app/models/__init__.py` so `Base.metadata` carries it. Verify: `uv run ruff check app` passes.
- [x] 1.2 Create `backend/alembic/versions/0005_budgets.py` in the house op-style with `down_revision = "0004_transactions"`: the `budgets` table, CHECK constraints (`month BETWEEN 1 AND 12`, `limit_amount > 0`), the BR-20 unique constraint on `(user_id, category_id, year, month)`, and `ix_budgets_user_period` on `(user_id, year, month)` (D5). Verify: `docker compose up -d` then `uv run alembic upgrade head` applies cleanly.
- [x] 1.3 Add `budgets` to `FRESH_TABLES` in `backend/tests/conftest.py` so per-test truncation covers the new table (D5). Verify: `uv run pytest -q` stays green after the migration is applied.

## 2. Budget schemas, service, and router

- [x] 2.1 Create `backend/app/schemas/budgets.py` per D2: `BudgetOut` (`id`, `month` as `YYYY-MM`, `category` embed with `id, name, color, icon_key, is_active`, `limit_amount`, `spent_amount`, `percentage`, `status`, `currency`) with amounts serialized as two-decimal strings via the house `@field_serializer` pattern, and `BudgetInput` (`category_id`, `month`, `limit_amount` as a decimal string) — snake_case keys only. Verify: `uv run ruff check app` passes and `uv run pytest -q` stays green.
- [x] 2.2 Create `backend/app/services/budgets.py` per D3: the `YYYY-MM` → year/month split, one batched grouped-sum query per (user, month) over the month-window predicate riding `ix_transactions_user_date`, `percentage` rounded to one decimal with the state derived from the rounded value (`ok` < 80, `warning` 80 ≤ p < 100, `exceeded` ≥ 100, BR-21), and list ordering by percentage descending with category-name tiebreak. Verify: `uv run ruff check app` passes.
- [x] 2.3 Create `backend/app/routers/budgets.py` per D4 and register it in `backend/app/main.py`: `GET /api/budgets?month=YYYY-MM` (required, regex-validated → house `422 VALIDATION_ERROR`), `POST` → `201`, `PUT /{budget_id}`, `DELETE /{budget_id}` → `204`; `_get_owned_budget` with the no-leak `404` (BR-05); creation/update validation order owned (`404`) → active (`422`) → `expense` type (`422`, BR-19) → positive limit (`422`, BR-02) → duplicate (`409`, BR-20, with `IntegrityError` mapped to the same `409`); updates that change category or month rejected with `422`. Verify: `uv run pytest -q` stays green and an unauthenticated call to each endpoint responds `401`.

## 3. Budget API tests

- [x] 3.1 Add ownership and creation tests to `backend/tests/test_budgets_api.py` using the `_register`/`_auth`/`_category_id` helpers: `401` without a token, cross-user `404`, own-only listing, income category `422` (BR-19), archived category `422`, foreign category `404`, non-positive limit `422` (BR-02), duplicate in the same month `409` (BR-20), and the same category in another month `201` (D14). Verify: `uv run pytest tests/test_budgets_api.py -k "creation or ownership"` passes.
- [x] 3.2 Add editing and deletion tests: a limit update persists and recomputes progress, a non-positive limit `422`s, an identity change `422`s and leaves the budget unchanged, and a delete responds `204` with the budget gone from the listing (D14). Verify: `uv run pytest tests/test_budgets_api.py -k "editing or deletion"` passes.
- [x] 3.3 Add progress and listing tests: spending across accounts sums into one budget; the `ok`/`warning`/`exceeded` boundaries including the `79.96 → 80.0` rounding promotion and exactly-80/exactly-100; zero spending stays `ok` at `0.0`; progress recomputes after a movement is edited or deleted via `_insert_movement` (D3, BR-21); listing order is percentage descending, an empty month returns `[]`, a budget of an archived category stays listed, and a malformed month `422`s (D14). Verify: `uv run pytest tests/test_budgets_api.py -k "progress or listing"` passes.

## 4. Category deletion seam and demo budgets

- [x] 4.1 Extend `_has_history` in `backend/app/routers/categories.py` with the budgets-existence check so a category holding any budget archives instead of deleting (D7, BR-14 — the main spec already demands it), and add the test to `backend/tests/test_categories_api.py`: deleting a category with only a budget marks it inactive and keeps the budget intact. Verify: `uv run pytest tests/test_categories_api.py` passes in full.
- [x] 4.2 Add `DemoBudgetSeed(months_ago, category, limit)` and the calibrated `DEMO_BUDGETS` to `backend/app/core/catalogs.py` — Alimentación `$130.000` against `$96.700` seeded spend (`74.4%` ok), Transporte `$12.000` against `$9.800` (`81.7%` warning), Suscripciones `$7.000` against `$8.400` (`120.0%` exceeded) — and seed them in `backend/app/services/demo_seed.py`'s creation-only path so idempotency is inherited (D6, US-02). Verify: `uv run pytest -q` stays green.
- [x] 4.3 Add demo coverage: a demo section in `test_budgets_api.py` asserting the current month's `GET /api/budgets` lists budgets in each of the three states and that demo mutations respond `403 DEMO_READ_ONLY`, and a budgets assertion in `test_auth_api.py`'s demo-seed idempotency test (D6, D14, US-02). Verify: `uv run pytest tests/test_budgets_api.py tests/test_auth_api.py` passes.
- [x] 4.4 Run the full backend gate with the Compose PostgreSQL up: `uv run ruff check app` and `uv run pytest -q` from `backend/` including every new and extended test file. Verify: both commands exit zero.

## 5. Frontend API module and cache coherence

- [x] 5.1 Create `frontend/src/api/budgets.ts` per D8: module-private payload interfaces, the public snake_case `Budget` interface with `Number()`-converted amounts via a `toBudget` mapper (the binding `config.yaml` rule — never camelCase), `apiFetch` calls, key `['budgets', month]`, and the hooks `useBudgets(month)`, `useCreateBudget`, `useUpdateBudget`, `useDeleteBudget` with `['budgets']` invalidation. Verify: `pnpm build` typechecks the module.
- [x] 5.2 Add `['budgets']` to the invalidations of the three transaction mutation hooks in `frontend/src/api/transactions.ts` so saved movements refresh every presented budget progress (D9, US-07). Verify: `pnpm build` passes and each mutation callback lists the budgets key.

## 6. Budget components and screen

- [x] 6.1 Create `frontend/src/components/BudgetProgressBar.tsx` per DESIGN.md §5.5 and D10: square `32×32 rounded-lg` `CategoryIcon`, truncated name, the amber (`bg-[#FEF3C7] text-[#92400E]`) and red (`bg-[#FFDAD6] text-[#93000A]`) alert pills from 80 percent onwards, `$ gastado / $ límite` in `tabular-nums` `body-sm`, the `h-2` `#EBEDFC` track, and state fills `#4648D4` / `#F59E0B` / `#BA1A1A` with width clamped to `Math.min(percentage, 100)` — pure presentational. Verify: `pnpm build` passes.
- [x] 6.2 Create `frontend/src/components/BudgetFormModal.tsx` per D11: the house `Modal` with controlled inputs, a category select fed by `useCategories` filtered to active `expense` categories, the screen's selected month as a static label, an `ARS $`-prefixed limit input with a client-side positivity check, and inline `role="alert"` errors via `errorMessage()` surfacing `409`/`422`/`DEMO_READ_ONLY` without navigating away. Verify: `pnpm build` passes.
- [x] 6.3 Create `frontend/src/pages/Budgets.tsx` per D11: page header with `MonthSelector` defaulting to the current month and the `Nuevo presupuesto` primary button, a white `divide-y` panel of `BudgetProgressBar` rows with `Pencil`/`Trash2` actions, delete confirmation, the friendly empty state for a month without budgets, and house loading/error states. Verify: `pnpm build` passes.
- [x] 6.4 Swap `/budgets` in `frontend/src/routes.tsx` to render the new page and delete `frontend/src/pages/SectionPlaceholder.tsx` after confirming it has no remaining consumers (D13 — mirrors change 05's placeholder deletion). Verify: `pnpm build` passes and navigating to `/budgets` shows the real screen.

## 7. Dashboard alerts panel

- [x] 7.1 Create `frontend/src/components/BudgetAlertsPanel.tsx` per D12: the "Presupuestos y Alertas" panel fetching `useBudgets(month)`, rendering only the `warning`/`exceeded` rows as `BudgetProgressBar`s (exceeded first via the endpoint's ordering), an all-clear state linking to `/budgets` when none alert, and house loading/error states. Verify: `pnpm build` passes.
- [x] 7.2 Turn the `LatestTransactions` row of `frontend/src/pages/Dashboard.tsx` into the `lg:grid-cols-2` split with `BudgetAlertsPanel`, stacking below `lg` — claiming the row change 05 reserved (D12, DESIGN.md §7.2, US-10). Verify: `pnpm build` passes and both panels render side by side on a desktop viewport.

## 8. End-to-end verification

- [x] 8.1 Run the frontend gates from `frontend/`: `pnpm build` and `pnpm lint` both exit zero. Verify: both commands exit zero.
- [x] 8.2 Manual demo-account pass on the dev servers: enter via "Probar Demo" and confirm the dashboard panel lists the seeded `warning`/`exceeded` budgets of the current month with amber/red bars, `/budgets` lists the three states with their semantic colors and pills, month switching refreshes the rows, and attempting any mutation surfaces the read-only error on the form (US-02, US-10, DESIGN.md §5.5). Verify: every observation matches `specs/budgets/spec.md` and `specs/dashboard/spec.md`.
- [x] 8.3 Manual fresh-user pass: register, see the budgets empty state, create a budget for the current month, edit its limit, save an expense on that category from the Transactions screen and confirm the budgets row and the dashboard panel update without a manual reload (US-07), then delete the budget after confirming. Verify: progress refreshes without a manual reload.

## Workflow follow-up

- Apply with `/opsx:apply 06-budgets-and-alerts` when implementation is ready to start.
- Archive with `/opsx:archive 06-budgets-and-alerts` after the review requirements are satisfied.
