# Design

## Context

- Change 04 shipped the full ledger: CRUD + filtered/paginated `GET /api/transactions`, per-account balances via `services/balances.py::current_balances`, and the Transactions screen. The `/dashboard` route still renders `src/pages/DashboardPlaceholder.tsx`, and no aggregation endpoint exists anywhere in `backend/app/`.
- Reusable seams, deliberately kept by 04: the `(user_id, transaction_date)` compound index `ix_transactions_user_date`; the month-window predicate (`transaction_date >= month_start AND < next_month_start`); `@field_serializer` two-decimal-string amounts; the `demo_read_only_guard` middleware, which passes every GET and blocks only mutations; the `apiFetch` wrapper and per-entity TanStack Query modules; `formatARS`/`formatTransactionDate` in `src/lib/format.ts`; and the private `monthOptions()` helper inside `src/pages/Transactions.tsx`.
- **Data-contract rule (binding, from `openspec/config.yaml`)**: public TS interfaces mirror the backend JSON with snake_case keys, converting amounts from decimal strings to numbers only; payload and filter types stay snake_case. The archived change-04 `design.md` D10 still says "camelCase `Transaction`" — that text is stale; the shipped code and `config.yaml` are authoritative. This change follows the rule and never introduces camelCase data contracts.
- Semantics are pre-fixed by docs: BR-22 (four KPIs), BR-23 (variation without division by zero), BR-24 (continuous evolution series), US-09 (screen acceptance), DESIGN.md §2.6 (chart palette), §3.1–3.3 (typography/ARS formatting), §5.2 (`KpiCard`), §5.7 (month selector), §7.2 (responsive reflow). Reference render: `docs/references/stitch-dashboard.png`.
- Recharts facts verified against current docs: Recharts 3 peer-declares `react ^19.0.0` (the project runs React 19.3.1, so no legacy peer resolution is needed) and expects `react-is` installed explicitly, matching the installed React version.

## Goals / Non-Goals

**Goals:**

- A read-only, month-scoped, owner-scoped aggregation API: KPIs with variation, continuous 6-month evolution, expense distribution by category.
- A dashboard screen faithful to DESIGN.md, composed from small presentational components, driven by TanStack Query hooks.
- Empty/edge states per US-09, working identically for the demo account (which seeds 6 months of history).

**Non-Goals:**

- The "Presupuestos y Alertas" panel — change 06 owns it; this change renders no budget UI and no placeholder for it.
- Landing-page work, code-splitting/lazy routes, and deploy hardening (font self-hosting, prod `SECRET_KEY`) — change 07.
- New tables, columns, or migrations — aggregation only.
- A "Nuevo movimiento" modal on the dashboard — the empty-state CTA routes to `/transactions`.
- A frontend test harness — still a recorded house non-goal from change 04.
- URL-synced month state — consistent with 04's recorded filter-state deferral; month lives in component state.

## Decisions

**D1 — Three month-scoped GET endpoints under `/api/dashboard`; latest movements reuse the existing list endpoint.**
`GET /api/dashboard/kpis?month=YYYY-MM`, `GET /api/dashboard/evolution?month=YYYY-MM`, and `GET /api/dashboard/expenses-by-category?month=YYYY-MM` — one endpoint per spec requirement, so the frontend issues three parallel TanStack queries with independent caches, and each maps to a focused backend test surface. The "Últimas transacciones" block calls the existing `GET /api/transactions?month=…&page_size=5&page=1`, which already returns rows ordered `transaction_date DESC, created_at DESC` with the account and category identity the block needs. `month` is required on the three new endpoints, validated `^\d{4}-(0[1-9]|1[0-2])$`, rejecting violations with the house `422 VALIDATION_ERROR` envelope. The evolution window is fixed at six months with no `months` parameter.
*Alternatives rejected:* a single monolithic `GET /api/dashboard/summary` (over-fetches, one coarse cache unit, couples three different refresh cadences); client-side aggregation over fetched transactions (ships every row to the browser, duplicates BR-22..24 logic, no single source of truth); a `months` query parameter (YAGNI — BR-24 allows 6 or 12, six matches the DESIGN.md preview, and a parameter can be added additively later).

**D2 — Aggregation SQL lives in a new `backend/app/services/dashboard.py`; the router stays a thin HTTP edge.**
The service reuses the house idioms: SQLAlchemy 2.0 `select()` + `func.sum` + `case` (as `services/balances.py` already does), the month-window predicate, and `GROUP BY`. KPI month sums are one grouped query per type over the indexed window; Balance Total reuses `current_balances()` as-is (it already covers archived accounts and accounts without movements, matching BR-10/BR-22); the evolution series is a single `GROUP BY to_char(transaction_date, 'YYYY-MM')` over the 6-month window, then Python stitches explicit zero entries for missing months onto a calendar-generated window (BR-24); the distribution joins `categories` for identity and groups expenses by category, ordered by sum descending. Percentages are computed in Python as `amount / total * 100` rounded to 2 decimals.
*Alternatives rejected:* aggregation inside the router (breaks the house thin-router convention and hampers unit testing); SQL views or a materialized summary table (schema churn and staleness bookkeeping for data that is cheap to aggregate at personal-finance scale); fetching all rows and summing in Python (moves cost off the `(user_id, transaction_date)` index for zero benefit).

**D3 — KPI semantics: BR-22 values, BR-23 variation with the null rule generalized to negatives.**
Ingresos/Gastos/Ahorro carry a signed variation against the previous calendar month, `((actual - anterior) / anterior) * 100`, returned as a number rounded to 2 decimals. BR-23 defines `anterior 0 + actual > 0 → null`; since Ahorro may legitimately be negative, the rule is implemented as `anterior 0 + actual ≠ 0 → null` and `anterior 0 + actual 0 → 0` — same observable behavior for the spec'd scenarios, safe for savings. Balance Total carries no variation at all; it is accompanied by `active_accounts`, the count behind the "En N cuentas activas" footer. Polarity interpretation — which variation counts as favorable — is deliberately frontend-only: income/savings up and expenses down are favorable; the API returns raw signed numbers.
*Alternatives rejected:* returning a pre-computed "favorable" boolean (duplicates display semantics into the contract); omitting variation for months without history (BR-23 requires an explicit null so the UI can say "Sin datos mes ant.").

**D4 — Wire schemas follow the house contract exactly.**
`DashboardKpisOut { month, balance_total, active_accounts, income, expense, savings, income_variation, expense_variation, savings_variation }`; `DashboardEvolutionOut { month, series: [{ month, income, expense }] }` in chronological order; `DashboardCategoryDistributionOut { month, items: [{ category_id, name, color, icon_key, amount, percentage }] }`. All amounts serialize as two-decimal strings via `@field_serializer` (the change-04 pattern); variations are JSON numbers or `null`; dates/months are `YYYY-MM` strings; every key is snake_case. Percentages may not sum to exactly 100 after rounding — accepted as display-level only.
*Alternatives rejected:* JSON floats for amounts (breaks the Decimal-to-string house rule and the frontend `Number()` mapper); camelCase keys (forbidden by the `config.yaml` convention); largest-remainder rounding to force a 100 sum (cosmetic complexity with no functional consumer).

**D5 — Frontend module `src/api/dashboard.ts` mirrors the contract; hooks per aggregate.**
Module-private payload interfaces + public interfaces with the same snake_case keys and `Number()`-converted amounts, exactly like `toTransaction`/`toAccount`. Hooks: `useDashboardKpis(month)`, `useDashboardEvolution(month)`, `useDashboardCategoryDistribution(month)`, keys `['dashboard', 'kpis', month]` / `['dashboard', 'evolution', month]` / `['dashboard', 'distribution', month]`; the movements block reuses `useTransactions({ month, page: 1, page_size: 5 })`.
*Alternatives rejected:* camelCase public types (explicitly forbidden, and the stale archived 04 `design.md` D10 must not be followed); a bespoke fetch path outside `apiFetch` (loses auth header and `ApiError` handling).

**D6 — Cache coherence: mutation hooks gain `['dashboard']` invalidation; no bespoke staleTime.**
The change-04 transaction mutation hooks (`useCreateTransaction`, `useUpdateTransaction`, `useDeleteTransaction`) add `['dashboard']` to their existing `invalidateQueries` calls alongside `ACCOUNTS_KEY`/`['transactions']`, so a movement saved from the Transactions screen can never leave a mounted dashboard stale. The app-wide default `staleTime: 0` is kept: the dashboard unmounts on navigation and refetches on return, exactly like every existing screen — no per-page cache policy to reason about.
*Alternatives rejected:* a dashboard-only `staleTime` (inconsistent, can show just-saved movements as stale); skipping the invalidation (relies on unmount timing, fragile if composition changes).

**D7 — Recharts 3 with `react-is`; two presentational chart components.**
`pnpm add recharts react-is` (Recharts 3 peer-declares React ^19 and expects `react-is` matching the installed React). `MonthlyEvolutionChart` (props: series): `ResponsiveContainer` + `AreaChart` with two `Area`s — income stroke `#00885D`, expense stroke `#6063EE`, both `strokeWidth: 2.5` with vertical linear gradients fading 18% → 0 (§2.6) — horizontal-only `CartesianGrid` in `#E5E7F6` dashed `4 4`, a compact Y-axis tick formatter (`$350k`, `$1.4M` per §3.3), a custom dark `Tooltip` (`#2C303B` bg, `#EEF0FF` text, month title in `#C0C1FF`, full unabbreviated ARS values, `tabular-nums`), white-bordered active dots, and height 256px (`h-64`) stepping down to 208px below `md` (§7.2). `CategoryDonutChart` (props: items, total): `PieChart` + `Pie` with per-slice `Cell` fills drawn from the ordered §2.6 palette (`#4648D4, #6B38D4, #00885D, #8455EF, #C0C1FF, #4EDEA3, #F59E0B, #94A3B8`), a 20px ring on a `w-44 h-44` box, the month's expense total centered (`headline-sm`), and a custom legend list (color dot, name, percentage) — plus an explicit no-data message when `items` is empty, per the empty-state spec. Both components are pure presentation (no fetching, no month state); the page composes them.
*Alternatives rejected:* Recharts' built-in tooltip/legend styling via `contentStyle` props alone (cannot reproduce the §2.6 dark tooltip typography cleanly); D3 directly or Chart.js (new paradigm for one page, heavier integration than declarative SVG components); donut built with plain SVG (hand-rolled arc math and animation for zero spec benefit).

**D8 — One `KpiCard` component, four configured instances, per DESIGN.md §5.2.**
Props: label, icon (with its 32×32 tinted container), amount, and a footer variant — account count for Balance Total, variation pill for the three monthly measures. The pill is green (`#6FFBBE/50` + `#006C49`) when the measure's polarity is favorable, red (`#FFDAD6/70` + `#93000A`) when unfavorable, neutral (`#EBEDFC` + `#464554`, text "Sin datos mes ant.") when the variation is `null`; favorable means variation > 0 for income/savings and < 0 for expenses. The main figure uses Plus Jakarta Sans 24px bold `#171B26` with `tabular-nums whitespace-nowrap`; a negative savings figure renders in `#BA1A1A` per §3.3. Icons per §5.2: `Landmark`, `TrendingUp`, `TrendingDown`, `PiggyBank` (all present in `lucide-react`).
*Alternatives rejected:* four bespoke card components (one card, four configs — the §5.2 anatomy is identical); computing polarity on the backend (see D3).

**D9 — `MonthSelector` pill plus a shared month library extracted from Transactions.**
`monthOptions()` and its es-AR labeling move from `src/pages/Transactions.tsx` into a new `src/lib/months.ts` (`monthOptions(limit)`, `monthLabel(month)`); `Transactions.tsx` imports them and keeps its own leading "Todos" option, unchanged. The dashboard renders the §5.7 selector — white pill, circular 28px `ChevronLeft`/`ChevronRight` buttons, centered "Diciembre 2026"-style label — navigating within the last twelve calendar months, never into the future, defaulting to the current month on load.
*Alternatives rejected:* duplicating the helper (two sources of truth for month labels); allowing arbitrary month typing (no product need, invites empty future months).

**D10 — Plus Jakarta Sans loaded via Google Fonts with a Tailwind v4 `@theme` token.**
Add the 500/600/700 weights with preconnects to `frontend/index.html` (matching how Inter loads today) and register `--font-display` in `src/index.css` `@theme` so `font-display` becomes a utility. Applied to `KpiCard` figures, the donut's centered total, and the `AccountSummaryCard` balance — §3.2 lists `headline-md` for both cards.
*Alternatives rejected:* self-hosting the font (deploy hardening is change 07's scope); a one-off inline `font-family` style (bypasses the token system Tailwind v4 gives us).

**D11 — Page composition and the budgets panel's future slot.**
`src/pages/Dashboard.tsx` replaces the placeholder in `routes.tsx` (the placeholder file is deleted). Layout: page header (`headline-lg` "Dashboard" + subtitle) with the `MonthSelector`; the `KpiCard` grid `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5`; charts row `lg:grid-cols-12` (evolution `lg:col-span-8`, donut `lg:col-span-4`), stacking below `lg`; the latest-movements panel rendered **full-width** this change. When change 06 lands its budgets panel, that row becomes the §7.2 two-column split — no scaffolding is built for it now.
*Alternatives rejected:* rendering an empty "Presupuestos" placeholder card (fabricates UI for a future change, violates honest-UI rules); half-width movements panel now (leaves an awkward hole until 06).

**D12 — Empty states route to the Transactions screen; no new forms on the dashboard.**
A user whose history is empty sees the friendly empty state whose CTA navigates to `/transactions` (the "Nuevo movimiento" modal lives there). A month without expenses renders the donut's no-data message; a month without movements renders the movements panel's no-data message. Loading and error states follow the house page pattern (`isLoading` text, `role="alert"` error block). The demo user has 73 seeded movements across six months and never reaches these states — no demo-specific branching.
*Alternatives rejected:* a dashboard-hosted quick-add modal (duplicates the 04 form surface for zero new capability); demo-specific copy (unreachable state).

**D13 — Backend tests in `backend/tests/test_dashboard_api.py` on the Compose-PostgreSQL conftest.**
Sections mirroring the house banner style: KPI sums and Balance Total (including an archived account and a movement-less account, BR-10/BR-22); variation rules — normal, `null`, both-zero, and negative-savings generalization (BR-23); evolution continuity across a year boundary and zero months (BR-24); distribution ordering, percentages, absent categories, empty month; ownership isolation across two users; `401` unauthenticated; `422` malformed month; demo token may read the aggregates (guard passes GETs). Edge months are seeded with the existing direct-SQL `_insert_movement` precedent.
*Alternatives rejected:* unit-testing the service with SQLite (house tests run on real PostgreSQL via Compose — `to_char` behavior included); frontend component tests (no harness is a recorded non-goal).

## File Structure (target)

```
backend/app/
  routers/dashboard.py                        # NEW — GET kpis / evolution / expenses-by-category
  schemas/dashboard.py                        # NEW — Dashboard*Out models, two-decimal string amounts
  services/dashboard.py                       # NEW — month sums, evolution stitching, distribution SQL
  main.py                                     # MOD — register the dashboard router
backend/tests/
  test_dashboard_api.py                       # NEW — aggregation endpoint coverage (D13)

frontend/index.html                           # MOD — Plus Jakarta Sans 500/600/700 + preconnects
frontend/src/index.css                        # MOD — @theme --font-display token
frontend/package.json                         # MOD — add recharts, react-is
frontend/src/api/dashboard.ts                 # NEW — module, mappers, query hooks (D5)
frontend/src/api/transactions.ts             # MOD — mutations invalidate ['dashboard'] (D6)
frontend/src/lib/months.ts                    # NEW — monthOptions()/monthLabel() extracted from Transactions (D9)
frontend/src/lib/format.ts                    # MOD — variation/percentage formatters if needed beyond template literals
frontend/src/pages/Transactions.tsx           # MOD — import months from lib (no behavior change)
frontend/src/components/KpiCard.tsx          # NEW — §5.2 card (D8)
frontend/src/components/MonthSelector.tsx     # NEW — §5.7 pill selector (D9)
frontend/src/components/MonthlyEvolutionChart.tsx  # NEW — Recharts area chart (D7)
frontend/src/components/CategoryDonutChart.tsx     # NEW — Recharts donut + legend (D7)
frontend/src/components/LatestTransactions.tsx    # NEW — compact list with AccountBadge + CategoryIcon
frontend/src/components/AccountSummaryCard.tsx    # MOD — font-display on the balance figure (D10)
frontend/src/pages/Dashboard.tsx              # NEW — the screen (D11, D12)
frontend/src/pages/DashboardPlaceholder.tsx   # DEL — replaced
frontend/src/routes.tsx                       # MOD — /dashboard → Dashboard
```

No migration: aggregation reads existing tables only; Alembic stays at `0004_transactions`.

## Risks / Trade-offs

- [Recharts adds roughly a hundred gzipped KB, borne on first dashboard visit] → accepted for v1; the route stays statically imported like every page, and code-splitting is deliberately deferred to change 07 with a recorded note.
- [Rounded percentages may not sum to exactly 100] → display-level only; nothing consumes the sum.
- [Aggregation cost grows with transaction volume] → bounded by the fixed 6-month window and `ix_transactions_user_date`; a personal ledger's realistic size makes this a single-digit-millisecond query.
- [`to_char(transaction_date, 'YYYY-MM')` bucketing assumes a plain DATE column] → true today (`transaction_date` is `Date`, no time-of-day, BR-17); recorded so a future schema change revisits it.
- [Month arithmetic crossing year boundaries (window including December→January)] → window generation uses plain `date` arithmetic in Python; a dedicated test covers a January-selected window.
- [Two change-04 files get touched (`api/transactions.ts` invalidation, `Transactions.tsx` extraction)] → mechanical edits with no intended behavior change, verified by `pnpm build`, `pnpm lint`, and a manual dev-server pass on the Transactions screen.
- [Google Fonts adds a third-party request] → consistent with the existing Inter loading; self-hosting deferred to change 07 hardening.

## Migration Plan

1. Backend first: `schemas/dashboard.py`, `services/dashboard.py`, `routers/dashboard.py`, registration in `main.py`, then `backend/tests/test_dashboard_api.py` — run `uv run pytest -q` (Compose PostgreSQL up). No Alembic revision; zero schema change.
2. Frontend: `pnpm add recharts react-is`; font links + `@theme` token; `lib/months.ts` extraction; `api/dashboard.ts` + invalidation additions; components; `Dashboard.tsx` + route swap, delete the placeholder.
3. Verification: `pnpm build` (typecheck), `pnpm lint`, then both dev servers and a manual pass — demo account (six seeded months, variation pills, charts, latest movements) and a fresh registered user (empty states, first-movement CTA).
4. Rollback: revert the `routes.tsx` swap and the router registration; the endpoints are additive read-only, so no data rollback exists. Nothing to un-migrate.
