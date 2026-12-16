# Proposal

## Why

SpendWise records every movement and shows where the money went (changes 01–05) but gives the user no way to control it before month's end: nothing flags a category that is quietly eating the budget. The product brief's MVP scope (§3.7, US-10) and the SDD roadmap reserve exactly this for `06-budgets-and-alerts` — monthly ARS limits per expense category, semantic progress bars, and proactive alerts at 80% (warning) and 100% (exceeded) per BR-19/20/21 and DESIGN.md §5.5. US-02 additionally requires the demo account to showcase budgets in the three alert states, and the codebase already carries the documented seams waiting for this change (the categories deletion BR-14 check, the demo-seed budgets, the `/budgets` placeholder route, and the dashboard's reserved two-column row from change-05 D11).

## What Changes

- **Backend budgets API (CRUD + computed progress)**: New authenticated endpoints under `/api/budgets` — create (`POST`), edit (`PUT /{id}`), delete (`DELETE /{id}`), and a month-scoped list (`GET ?month=YYYY-MM`) — enforcing BR-19 (only active `expense` categories), BR-02 (strictly positive limit), BR-20 (one budget per category and month, `409 Conflict` on duplicates), and owner isolation (BR-04/05). The list computes progress live per BR-21: `spent_amount` is the category's expense sum for that calendar month regardless of account, `percentage` is rounded to one decimal, and the state is `ok` (<80%), `warning` (≥80% and <100%), or `exceeded` (≥100%).
- **Budget model + migration**: New `budgets` table — uuid PK, user/category FKs, `year` + `month`, `limit_amount NUMERIC(12, 2)` with a `> 0` check, `currency` defaulting to `'ARS'` (BR-03) — with the BR-20 unique constraint on `(user_id, category_id, year, month)`; new Alembic revision `0005_budgets`.
- **Budgets screen**: Replace the `/budgets` placeholder with the real management screen per US-10 and DESIGN.md §5.5: a month selector defaulting to the current month, `BudgetProgressBar` rows showing the category icon and name, `$ gastado / $ límite` in ARS, the percentage, and the semantic colors (`<80%` indigo, `80%–99%` amber, `≥100%` red with their alert pills), a create/edit modal limited to active expense categories with an `ARS $`-prefixed amount, delete with confirmation, backend errors surfaced on the form, and a friendly empty state.
- **Dashboard alerts widget**: Claim the row change 05 deliberately left unclaimed: the dashboard's bottom row becomes the DESIGN.md §7.2 two-column split — latest movements plus a "Presupuestos y Alertas" panel listing the selected month's `warning` and `exceeded` budgets (US-10), with an all-clear state and a call to action to manage budgets.
- **Category deletion closes the BR-14 seam**: the categories deletion check gains the budgets existence test the main spec already demands ("no transaction **or budget** history") — the seam is documented in `routers/categories.py::_has_history`.
- **Demo seed budgets**: seed the demo account's current month with budgets calibrated against the deterministic seeded spending so all three states (`ok`, `warning`, `exceeded`) are visible (US-02), staying idempotent like the rest of the seed.
- **Cache coherence**: transaction mutations gain `['budgets']` invalidation (US-07 — saving a movement refreshes the budgets screen and the dashboard panel), and budget mutations invalidate `['budgets']`.
- **Scope deferrals, recorded deliberately**: alerts are reactive UI states only — no email/push/browser notifications (the brief's "alertas proactivas" is the in-app 80%/100% feedback); landing-page polish belongs to `07-landing-page-and-polish`; future-month budgeting stays API-capable but not surfaced by the house month selector.

## Capabilities

### New Capabilities

- `budgets`: Monthly ARS spending limits per expense category — owned by each user, validated against the business rules, with live progress computation, 80%/100% alert states, and the screen that manages them.

### Modified Capabilities

- `dashboard`: the dashboard screen requirement gains the budget alerts panel in a two-column bottom row, plus a new requirement defining what the panel presents (the month's `warning`/`exceeded` budgets, all-clear state, and path to manage them).
- `demo-account`: the starter-data requirement now also seeds current-month budgets covering the three alert states, keeping the never-duplicate guarantee.

## Impact

- **Backend**: new `backend/app/models/budget.py`, `backend/app/schemas/budgets.py`, `backend/app/services/budgets.py` (progress SQL reusing the `ix_transactions_user_date` index and the month-window predicate), and `backend/app/routers/budgets.py` registered in `app/main.py`; new Alembic revision `0005_budgets` (head today is `0004_transactions`); `routers/categories.py::_has_history` gains the budgets check (BR-14); `core/catalogs.py` + `services/demo_seed.py` gain the calibrated `DEMO_BUDGETS` seed; `tests/conftest.py` `FRESH_TABLES` adds `budgets`; new `backend/tests/test_budgets_api.py` plus demo-seed and category-deletion coverage extensions.
- **Frontend**: new `src/api/budgets.ts` (snake_case contract, amounts converted via `Number()` — the binding `config.yaml` rule); new `src/components/BudgetProgressBar.tsx` (DESIGN.md §5.5) and `src/components/BudgetAlertsPanel.tsx`; a budget create/edit form in the house `Modal` + controlled-input pattern; `src/pages/Budgets.tsx` replacing the `SectionPlaceholder` route in `src/routes.tsx` (the placeholder file is deleted, mirroring change 05's placeholder removal); `src/pages/Dashboard.tsx` bottom row becomes `lg:grid-cols-2`; `src/api/transactions.ts` mutations add `['budgets']` to their invalidations.
- **Dependencies**: none — Recharts, Lucide, and every other needed library are already installed.
- **Demo mode**: automatic — the existing middleware blocks only mutations, so demo visitors get the full read-only budgets experience over their seeded three-state data.
- **No breaking changes**: all additions are a new table, new endpoints, and new UI; existing endpoints, schemas, and screens are untouched except the two documented seams (categories deletion check, transaction-mutation invalidations) whose observable behavior the main specs already specify.
