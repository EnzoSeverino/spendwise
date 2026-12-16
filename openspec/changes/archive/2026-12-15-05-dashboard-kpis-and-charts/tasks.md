# Tasks

## 1. Backend aggregation schemas and service

- [x] 1.1 Create `backend/app/schemas/dashboard.py` with `DashboardKpisOut` (`month`, `balance_total`, `active_accounts`, `income`, `expense`, `savings`, `income_variation`, `expense_variation`, `savings_variation`), `DashboardEvolutionOut` (`month`, `series` of `{month, income, expense}`), and `DashboardCategoryDistributionOut` (`month`, `items` of `{category_id, name, color, icon_key, amount, percentage}`), serializing every amount as a two-decimal string via the house `@field_serializer` pattern and keeping all keys snake_case (D4). Verify: `uv run ruff check app` passes and `uv run pytest -q` stays green.
- [x] 1.2 Create `backend/app/services/dashboard.py` with the month-window helpers (month start / next-month start / six-month evolution window with year rollover), per-type month sums, Balance Total reusing `services/balances.py::current_balances` plus the active-account count, and the distribution query joining `categories` ordered by spent amount descending with percentages rounded to 2 decimals (D2, BR-22). Verify: `uv run ruff check app` passes and `uv run pytest -q` stays green.
- [x] 1.3 Implement in the same service the BR-23 variation for income, expenses, and savings — `((actual - anterior) / anterior) * 100` rounded to 2 decimals, `null` when the previous month is `0` and the current value is not (including the negative-savings generalization), `0` when both are `0` — and the BR-24 evolution stitching that fills calendar-generated months without movements with explicit zero entries. Verify: `uv run ruff check app` passes and `uv run pytest -q` stays green.

## 2. Dashboard endpoints and API tests

- [x] 2.1 Create `backend/app/routers/dashboard.py` with `GET /api/dashboard/kpis`, `GET /api/dashboard/evolution`, and `GET /api/dashboard/expenses-by-category`, each taking a required `month` validated as `^\d{4}-(0[1-9]|1[0-2])$` (rejecting malformed values with the house `422 VALIDATION_ERROR` envelope) behind `get_current_user`, and register the router in `backend/app/main.py` (D1). Verify: `uv run pytest -q` stays green and an unauthenticated call to each endpoint responds `401 UNAUTHORIZED`.
- [x] 2.2 Add KPI tests to `backend/tests/test_dashboard_api.py` covering month sums, negative savings, and Balance Total with a movement-less account and an archived account with history (BR-22, BR-10). Verify: `uv run pytest tests/test_dashboard_api.py -k "kpis"` passes.
- [x] 2.3 Add variation tests covering the computed case, the `null` case when the previous month is `0`, the `0` case when both months are `0`, and the negative-savings generalization (BR-23, D3). Verify: `uv run pytest tests/test_dashboard_api.py -k "variation"` passes.
- [x] 2.4 Add evolution tests covering the six-month window ending at the selected month, explicit zero months, a January-selected window crossing the year boundary, and per-month totals matching seeded movements (BR-24, D13). Verify: `uv run pytest tests/test_dashboard_api.py -k "evolution"` passes.
- [x] 2.5 Add distribution tests covering descending order, percentages of the month's total, categories without spending being absent, and the empty-list month (D2, D4). Verify: `uv run pytest tests/test_dashboard_api.py -k "distribution"` passes.
- [x] 2.6 Add guard tests covering ownership isolation across two users, `401` without a token, `422` for a malformed month, and a demo token reading all three aggregates successfully (D13). Verify: `uv run pytest tests/test_dashboard_api.py` passes in full and `uv run pytest -q` reports the whole suite green.

## 3. Frontend foundations: chart dependency, fonts, shared month library

- [x] 3.1 Install the chart stack with `pnpm add recharts react-is` from `frontend/` — Recharts 3 peer-declares React ^19 and expects `react-is` matching the installed React (D7). Verify: installation succeeds and `pnpm build` stays green.
- [x] 3.2 Load `Plus Jakarta Sans` (weights 500/600/700 with preconnects) in `frontend/index.html`, register `--font-display` in the `@theme` block of `frontend/src/index.css` so `font-display` becomes a utility, and apply it to the balance figure of `frontend/src/components/AccountSummaryCard.tsx` (D10, DESIGN.md §3.2). Verify: `pnpm build` passes and the accounts/transactions summary balances render in the display font on the dev server.
- [x] 3.3 Create `frontend/src/lib/months.ts` exporting `monthOptions(limit)` and `monthLabel(month)` extracted from `src/pages/Transactions.tsx`, and refactor `Transactions.tsx` to import them while keeping its own leading "Todos" option and behavior unchanged (D9). Verify: `pnpm build` passes and the Transactions month filter still offers the same months with the same labels.
- [x] 3.4 Add the missing formatters to `frontend/src/lib/format.ts`: a signed es-AR variation formatter for pills (e.g. `+8,4` / `-4,2`) and a compact axis formatter for chart ticks (`$350k`, `$1,4M` per DESIGN.md §3.3). Verify: `pnpm build` passes.

## 4. Dashboard API module and cache coherence

- [x] 4.1 Create `frontend/src/api/dashboard.ts` with module-private payload interfaces plus public snake_case interfaces converting amounts via `Number()` (exactly the `toTransaction` pattern), `apiFetch` calls for the three endpoints, query keys `['dashboard', 'kpis', month]` / `['dashboard', 'evolution', month]` / `['dashboard', 'distribution', month]`, and the hooks `useDashboardKpis(month)`, `useDashboardEvolution(month)`, `useDashboardCategoryDistribution(month)` — never camelCase data contracts (D5, config.yaml rule; the archived 04 `design.md` D10 camelCase text is stale). Verify: `pnpm build` typechecks the module.
- [x] 4.2 Extend the transaction mutation hooks in `frontend/src/api/transactions.ts` to invalidate `['dashboard']` alongside their existing invalidations so saved movements refresh mounted dashboard aggregates (D6). Verify: `pnpm build` passes and each mutation callback lists the dashboard key.

## 5. Dashboard components

- [x] 5.1 Create `frontend/src/components/KpiCard.tsx` per DESIGN.md §5.2 and D8: label with its 32×32 tinted icon box (`Landmark`, `TrendingUp`, `TrendingDown`, `PiggyBank`), `font-display` 24px bold `tabular-nums whitespace-nowrap` figure in `#171B26` (negative savings in `#BA1A1A`), and a footer variant — active-account count for Balance Total, or a variation pill that is green for favorable, red for unfavorable, and the neutral "Sin datos mes ant." when the variation is `null`. Verify: `pnpm build` passes.
- [x] 5.2 Create `frontend/src/components/MonthSelector.tsx` per DESIGN.md §5.7 and D9: white pill with circular 28px `ChevronLeft`/`ChevronRight` buttons and a centered es-AR month label, navigating within the last twelve months and never into the future. Verify: `pnpm build` passes.
- [x] 5.3 Create `frontend/src/components/MonthlyEvolutionChart.tsx` per DESIGN.md §2.6 and D7: `ResponsiveContainer` + `AreaChart` with income `#00885D` and expense `#6063EE` areas (2.5 stroke, 18%→0 gradients), horizontal-only `#E5E7F6` dashed grid, compact Y-axis ticks, a custom dark tooltip (`#2C303B`/`#EEF0FF`, month title `#C0C1FF`, full ARS values), and `h-64` stepping down to `h-52` below `md` — pure presentational props. Verify: `pnpm build` passes and the chart renders against demo data on the dev server.
- [x] 5.4 Create `frontend/src/components/CategoryDonutChart.tsx` per DESIGN.md §2.6 and D7: `PieChart` with per-slice `Cell` fills from the ordered eight-color palette, a 20px ring on a `w-44 h-44` box, the month's expense total centered, a custom legend (color dot, name, percentage), and an explicit no-data message when `items` is empty. Verify: `pnpm build` passes and the donut renders against demo data on the dev server.
- [x] 5.5 Create `frontend/src/components/LatestTransactions.tsx` as the DESIGN.md §5.6 compact list variant: `40x40` circular `CategoryIcon`, description + `formatTransactionDate` stack, `AccountBadge`, right-aligned signed amount (`+` in `#006C49` for income, `-` in `#171B26` for expense), rows split by `divide-y` — fetching its rows via the existing `useTransactions({ month, page: 1, page_size: 5 })`. Verify: `pnpm build` passes.

## 6. Dashboard screen and routing

- [x] 6.1 Create `frontend/src/pages/Dashboard.tsx` composing the screen per D11 and D12: month state defaulting to the current month, page header with the `MonthSelector`, the four `KpiCard`s in `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5`, the charts row `lg:grid-cols-12` (evolution `lg:col-span-8`, donut `lg:col-span-4`), the `LatestTransactions` panel full-width (its future two-column split belongs to change 06), house-pattern loading and `role="alert"` error states, and the friendly empty state whose CTA navigates to `/transactions` (US-09). Verify: `pnpm build` passes.
- [x] 6.2 Swap `/dashboard` in `frontend/src/routes.tsx` to render the new page and delete `frontend/src/pages/DashboardPlaceholder.tsx`. Verify: `pnpm build` passes and navigating to `/dashboard` shows the real screen.

## 7. End-to-end verification

- [x] 7.1 Run the backend suite with the Compose PostgreSQL up: `docker compose up -d` then `uv run pytest -q` from `backend/` — the full suite including `test_dashboard_api.py` passes. Verify: pytest exits zero with no failures.
- [x] 7.2 Run the frontend gates: `pnpm build` and `pnpm lint` from `frontend/` both pass, and a quick Transactions-screen pass confirms the month-lib extraction changed nothing (D9). Verify: both commands exit zero.
- [x] 7.3 Manual demo-account pass on the dev servers: enter via "Probar Demo", confirm the four KPI cards with correctly colored variation pills, the six-month evolution chart with dark ARS tooltips, the donut with legend and percentages, the five latest movements with account badges and category icons, and month switching refreshing every panel — plus panel stacking below desktop width (US-09, DESIGN.md §7.2). Verify: every observation matches the spec'd behavior in `specs/dashboard/spec.md`.
- [x] 7.4 Manual fresh-user pass: register a new account, confirm the dashboard's empty state with its CTA routing to `/transactions`, register a first movement there, return to the dashboard and confirm the KPIs and charts reflect it immediately (D6, US-09). Verify: the aggregates update without a manual reload.

## Workflow follow-up

- Apply with `/opsx:apply 05-dashboard-kpis-and-charts` when implementation is ready to start.
- Archive with `/opsx:archive 05-dashboard-kpis-and-charts` after the review requirements are satisfied.
