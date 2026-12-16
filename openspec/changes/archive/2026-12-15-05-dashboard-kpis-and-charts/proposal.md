# Proposal

## Why

SpendWise records every movement (changes 01–04) but answers no questions about them: the user cannot see at a glance what they earned, spent, and saved in a month, where the money went by category, or how the last months trended. The product brief's MVP scope (§3.6, US-09) and the SDD roadmap reserve exactly this for `05-dashboard-kpis-and-charts`: SQL aggregation endpoints plus the dashboard screen with Recharts — the flagship view that turns the ledger into a daily-use tool.

## What Changes

- **Backend aggregation API (read-only)**: New authenticated GET endpoints that compute, per user and selected month: the four KPIs of BR-22 (Balance Total from account balances, Ingresos del mes, Gastos del mes, Ahorro del mes) each with the month-over-month variation of BR-23 (no division by zero), and the expense distribution by category with percentages; plus a continuous income/expense monthly series (BR-24) where empty months return explicit zeros so the chart has no broken gaps.
- **Dashboard screen**: Replace the `/dashboard` placeholder with the real screen per DESIGN.md §5.2, §2.6 and US-09: a month/year selector (DESIGN.md §5.7), the four `KpiCard`s with variation pills (green favorable / red unfavorable / neutral "Sin datos mes ant." when the previous month is empty), the monthly-evolution `AreaChart` and the category-distribution donut with the exact §2.6 Recharts palette, and an "Últimas transacciones" block (top 5) showing each movement's account logo and category icon — the latest movements reuse the existing `GET /api/transactions` with a small page size rather than a new endpoint.
- **Empty and edge states**: friendly empty states with a direct CTA to register the first movement for users without history (US-09), continuous zero-filled chart months (BR-24), and `null` variation surfaced as "Sin datos mes ant." (BR-23).
- **New frontend dependency and font**: add `recharts`, and load `Plus Jakarta Sans` (required by DESIGN.md §3.1 for KPI figures and card balances; only Inter is loaded today).
- **Scope deferrals, recorded deliberately**: the "Presupuestos y Alertas" panel of the dashboard belongs to `06-budgets-and-alerts` — this change leaves that space unclaimed and adds no budget behavior; landing-page polish belongs to `07-landing-page-and-polish`.

## Capabilities

### New Capabilities

- `dashboard`: The monthly financial overview for the authenticated user — KPI summary with month-over-month variation, a continuous income/expense evolution series, expense distribution by category, the latest movements, and the SPA screen that presents all of them for a user-selected month.

### Modified Capabilities

- None. Replacing the placeholder content at `/dashboard` is implementation of the already-specified `app-navigation` reachability, not a requirement change; the aggregation reads compose existing `transactions` and `accounts` behaviors without altering them.

## Impact

- **Backend**: new `backend/app/routers/dashboard.py` (registered in `app/main.py`), new `backend/app/schemas/dashboard.py` (amounts serialized as two-decimal strings via the house `@field_serializer` pattern), aggregation SQL reusing the existing `(user_id, transaction_date)` index and the `services/balances.py` seam for Balance Total (BR-08/BR-22), and a new `backend/tests/test_dashboard_api.py` on the Compose-PostgreSQL conftest. No migration — pure aggregation over existing tables.
- **Frontend**: `src/pages/DashboardPlaceholder.tsx` replaced by a real `src/pages/Dashboard.tsx` in `src/routes.tsx`; new `src/api/dashboard.ts` module (snake_case interfaces mirroring the backend JSON, amounts converted to `number`, house convention); new components `KpiCard`, `MonthSelector`, and the two chart views; new formatters (variation percentage, month label) in `src/lib/format.ts`; `recharts` added to `package.json`; `Plus Jakarta Sans` loaded in `frontend/index.html`.
- **Dependencies**: `recharts` (new, frontend only). No backend dependency changes.
- **Demo mode**: automatic — the existing middleware blocks only mutations, so demo visitors get the full read-only dashboard over their seeded 6-month history.
- **No breaking changes**: all additions are new read-only endpoints and new UI; existing endpoints, schemas, and screens are untouched.
