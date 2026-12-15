# Design

## Context

See `proposal.md` — Why for motivation. What constrains the approach:

- **Backend conventions** (from changes 01–03): models in `app/models/` with `Uuid` primary keys (`gen_random_uuid()` server default), `Numeric(12, 2)` money handled as `Decimal`, **no ORM `relationship()` declarations** (ownership enforced by `user_id`-filtered queries), hand-written Alembic migrations (latest: `0003_accounts_and_categories`), per-entity Pydantic schema files (`XIn` / `XUpdateIn` / `XOut`, `from_attributes`), module-level router helpers (`_get_owned_*` for the BR-05 404 no-leak, `_ensure_*_free` for friendly 409 pre-checks backed by partial unique indexes), `AppError` factories in `app/core/errors.py` rendered as `{"code", "message"}` envelopes, and Spanish user-facing messages behind English identifiers.
- **Money contract** (change-03 design D2): JSON amounts are two-decimal strings, never floats; the `@field_serializer` pattern in `app/schemas/account.py` is the precedent.
- **Seams deliberately left open for this change**: `app/services/balances.py::current_balances()` currently returns `initial_balance` per account and its docstring says change 04 replaces the body with the BR-08 aggregation; `_has_history()` in `app/routers/accounts.py` and `app/routers/categories.py` stubs return `False`; `app/services/demo_seed.py` says changes 04–06 extend it; `tests/conftest.py::FRESH_TABLES = "users, accounts, categories"` needs the new table. Change-03 design D4 fixed the contract this change must honor: from change 04 on, `DELETE` of an entity with history responds `200 OK` with the archived entity instead of `204`.
- **Demo guard is already generic**: `demo_read_only_guard` HTTP middleware in `app/main.py` blocks every non-auth `/api/` mutation for `is_demo` tokens with `403 DEMO_READ_ONLY` — a transactions router is covered with zero per-route work.
- **Frontend conventions**: `apiFetch` in `src/api/client.ts` (throws `ApiError` with `.status`/`.code`), per-entity API modules co-locating payload types (snake_case), public interfaces (camelCase), and TanStack Query hooks (`ACCOUNTS_KEY = ['accounts'] as const` — no parameterized key exists yet); pages use inline form components inside `components/Modal.tsx`, `isDemo` hides mutation entry points, `errorMessage()` surfaces backend messages; `lib/format.ts` has `formatARS` but no date helper; `/transactions` currently renders `SectionPlaceholder`; there is no frontend test infrastructure (screens are verified via the dev server, per change-03 non-goals).

## Goals / Non-Goals

**Goals:**

- Transactions CRUD with BR-16 reference validation, BR-02 positive amounts, BR-03 ARS default currency, BR-17 ordering, BR-18 bounded descriptions — fully covered by backend tests.
- A list endpoint that satisfies US-08: combined month/date-range, type, category, account, and description-search filters with bounded pagination and a total count.
- Activate BR-08 (movement-derived balances), BR-10/BR-14 (archive-on-delete) behind the existing function signatures, honoring change-03 D4's `204`/`200` DELETE contract.
- A transactions screen faithful to `DESIGN.md` §5.6/§5.7/§7.2, including the first parameterized TanStack Query key and invalidation of account balances on every mutation.
- A demo account with a deterministic multi-month ARS history whose balances derive from movements.

**Non-Goals:**

- Dashboard aggregation endpoints and Recharts views (change 05), budgets (change 06), CSV export, USD multi-currency.
- Sort parameters on the list (the order is fixed by BR-17), accent-insensitive search, URL-synced filter state.
- New dependencies: no date library (native `<input type="date">`), no TanStack Form, no Zustand, no frontend test harness.

## Decisions

**D1 — `Transaction` model and migration `0004_transactions`.**
Columns follow the existing model grammar: `id` (`Uuid`, server default `gen_random_uuid()`), `user_id`/`account_id`/`category_id` (`Uuid` FKs to `users`/`accounts`/`categories`, `NOT NULL`, **no cascade** — history is preserved because referenced entities archive instead of being deleted), `type` (`String(10)`, DB `CHECK` in `income`/`expense`, mirroring the `accounts.type` CHECK), `amount` (`Numeric(12, 2)`, DB `CHECK amount > 0` enforcing BR-02 at the storage layer), `currency` (`String(3)`, server default `'ARS'`, BR-03), `transaction_date` (`Date`, BR-17), `description` (`String(140)`, nullable, BR-18), and timezone-aware `created_at`/`updated_at` exactly like `Account`. No ORM relationships — ownership stays query-filtered, matching the codebase. Migration is hand-written `op.create_table` style (project convention; autogenerate output is not trusted here), `down_revision = '0003_accounts_and_categories'`, with indexes `ix_transactions_user_id`, `ix_transactions_user_date (user_id, transaction_date)` (serves the default order and every date filter), `ix_transactions_user_account (user_id, account_id)` and `ix_transactions_user_category (user_id, category_id)` (serve their filters), and a clean reverse `downgrade()`. *Alternatives rejected*: a `transactions`-only index (the list always filters by `user_id`, so compound indexes win); `TIMESTAMP` for `transaction_date` (BR-17 fixes `DATE`); cascade FKs (would allow destroying history, the opposite of BR-10/BR-14).

**D2 — Money and dates over the wire stay strings.**
`amount` is `Decimal` with `Field(gt=0, max_digits=12, decimal_places=2)` serialized as a two-decimal string via the change-03 `@field_serializer` pattern; `transaction_date` is a Python `date` serialized as ISO `YYYY-MM-DD`. *Alternative rejected*: JSON floats — already banned by change-03 D2 and BR-01.

**D3 — Validation order and error codes (BR-16).**
On create and update the router resolves references in a fixed order: account and category must exist and be owned (`404`, reusing the existing no-leak envelope pattern — an unknown id and a foreign id are indistinguishable, BR-05), then must be active (`422` `TRANSACTION_ACCOUNT_INACTIVE` / `TRANSACTION_CATEGORY_INACTIVE`), then the transaction's `type` must equal the category's `type` (`422` `TRANSACTION_TYPE_MISMATCH`); Pydantic owns amount/description shape validation (`422` generic validation envelope). New `AppError` factories in `app/core/errors.py` follow the `ACCOUNT_NAME_TAKEN` naming style; a `TRANSACTION_NOT_FOUND` (404) mirrors the entity helpers. *Alternative rejected*: folding inactive/mismatch into generic 422s without codes — the frontend and tests match on exact envelopes everywhere else; codes keep that contract.

**D4 — Full-replacement `PUT`, no `PATCH`.**
`TransactionUpdateIn(TransactionIn)` with `extra="forbid"` (the categories' update pattern) requires the complete body on update, exactly like accounts and categories. Editing revalidates everything, including a changed `account_id`/`category_id`. *Alternative rejected*: partial `PATCH` semantics — no precedent in the codebase and it doubles the validation surface for no user need.

**D5 — List contract: page envelope, month XOR range, ILIKE search, fixed order.**
`GET /api/transactions` accepts `page` (default 1), `page_size` (default 20, clamped `le=100`), `type` (`income`/`expense`, absent = all), `category_id`, `account_id`, `month` (`YYYY-MM`), `date_from`/`date_to` (inclusive ISO dates, each independently optional), and `search`. `month` combined with `date_from`/`date_to` is a `422` — two overlapping date semantics would be ambiguous; `date_from > date_to` is also `422`. `search` is a case-insensitive contains match on `description` (`ILIKE '%…%'`). Order is fixed `transaction_date DESC, created_at DESC` (BR-17) — no sort parameter. The response is `TransactionPageOut {items, total, page, page_size}`; `total` comes from a separate `COUNT` with the same filters. *Alternatives rejected*: cursor pagination (US-08 wants numbered pages and a "Mostrando X–Y de Z" footer); `Link` headers (untyped, harder for the SPA); sort params (YAGNI, BR-17 fixes one order).

**D6 — `TransactionOut` embeds account and category display objects.**
Each item carries `account: {id, name, icon_key}` and `category: {id, name, type, color, icon_key}`, joined at query time. Rows are self-sufficient: the screen needs no client-side join, and — decisively — a transaction referencing an **archived** account or category still renders with full identity, while the accounts/categories list endpoints deliberately return only active entities, so a client-side join would render nameless rows for archived references. Joining (not copying) also means later renames recolor/rewrite history naturally. *Alternatives rejected*: client-side join from the existing queries (breaks on archived refs, adds coupling); point-in-time snapshot columns (duplicates data, renames wouldn't propagate — worse for a personal tracker where the current taxonomy is the truth).

**D7 — Balance activation: one aggregation query.**
`current_balances(session, user_id)` keeps its signature; its body becomes a single query over `accounts LEFT JOIN transactions` grouped by account: `initial_balance + COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE -amount END), 0)`. It covers **active and archived** accounts of the user — BR-10 keeps archived accounts in historical calculations, and the current implementation already returns a dict for every owned account. No stored running total is ever introduced (the accounts spec forbids it). *Alternatives rejected*: per-account balance maintenance on each write (race-prone, violates "computed, never stored"); N+1 per-account sums (one indexed `GROUP BY` per listing is cheaper).

**D8 — Archive activation and the `204`/`200` DELETE contract.**
`_has_history()` in the accounts router becomes `EXISTS(… transactions.account_id = X)`; in the categories router, `EXISTS(… transactions.category_id = X)` (budgets join in change 06 — the helper stays the single seam). `DELETE` responds `204 No Content` on physical delete and `200 OK` with the archived entity JSON (`is_active=false`) when history forces archiving — the contract change-03 D4 fixed for this change. The SPA's account/category delete hooks tolerate both: `204` → the entity vanishes; `200` → it vanishes from the listing (archived accounts/categories are excluded by the default lists) **and** the screen shows the archival notice US-05 requires ("se archivó, el historial se conserva"). *Alternative rejected*: keeping `204` for both branches — the archive outcome is information the user must see, and a `204` cannot carry it.

**D9 — Demo transactions: deterministic catalog, dates relative to seed time.**
`app/core/catalogs.py` gains a `DemoTransactionSeed` dataclass — `months_ago`, `day`, `type`, `amount` (string), `account` (name), `category` (name), `description` — and a `DEMO_TRANSACTIONS` list of roughly 70–90 rows spanning the last five to six months (current month partial): recurring monthly patterns (Sueldo on Banco Galicia, Freelance/Extras, Alimentación and Transporte several times a month, Vivienda, Suscripciones, Ocio, Salud, Compras) distributed across Efectivo, Mercado Pago, and Banco Galicia with realistic ARS magnitudes. `demo_seed.py` resolves account/category names to ids inside the same seeding transaction and computes each date from *today* (day clamped to the month's length), so a fresh deployment always seeds a recent-looking history; balances come out movement-derived per the modified demo spec. No randomness — the seed is a reproducible catalog in the `DEFAULT_CATEGORIES` style, and tests can assert on spans and coherence instead of fixtures. *Alternatives rejected*: random generation (irreproducible, untestable); fixed absolute dates (the demo would look stale as calendar time passes).

**D10 — Frontend API module with the codebase's first parameterized query key.**
`src/api/transactions.ts` follows the accounts/categories module grammar: `TransactionPayload` (snake_case, nested `account`/`category` refs, string `amount`), public `Transaction` (camelCase, `amount: number` via the `toAccount` precedent — safe: 12-digit ARS magnitudes sit far below `Number.MAX_SAFE_INTEGER`), and `TransactionInput` (payload-shaped: string `amount`, `transaction_date` as `YYYY-MM-DD`, `description: string | null`). Filters are one interface — `{page, search, type: 'all' | 'income' | 'expense', categoryId, accountId, month}` — and the key becomes a factory `transactionsKey(filters) => ['transactions', filters] as const`, the first parameterized key in the codebase. `toQuery()` drops nulls and `'all'`/page-1 defaults so the URL stays clean. Mutations invalidate the `['transactions']` prefix (every filter combination) **and** `ACCOUNTS_KEY` — balances live in the accounts query and every movement changes them. Any filter change resets `page` to 1. *Alternatives rejected*: leaving page out of the key (back/forward and refetch windows would desync); invalidating only the active filter key (stale windows for other filters).

**D11 — Date rendering: es-AR day-month-year, no clock.**
`lib/format.ts` gains `formatTransactionDate(iso: string)` rendering `14 Dic 2026` via `Intl.DateTimeFormat('es-AR', …)`. `DESIGN.md` §5.6 shows `14 Dic, 18:40`, but BR-17 fixes `transaction_date` as `DATE` — there is no time of day to render, so the clock is a documented deviation, recorded here and in the proposal's deferrals. *Alternative rejected*: storing `TIMESTAMP` to match the mock — contradicts BR-17 and buys nothing for a personal ledger.

**D12 — Transactions screen composition.**
`src/pages/Transactions.tsx` mirrors the Accounts/Categories page skeleton (loading / `role="alert"` error / guarded content, `isDemo` hiding, `errorMessage` on forms) and adds, per `DESIGN.md`: an **account summary strip** built from a shared `AccountSummaryCard` extracted from `Accounts.tsx` (optional `onSelect`; the Transactions strip is static and renders no "Agregar cuenta" card — account management lives in Cuentas); a header with the `Nuevo movimiento` primary button (label without a duplicate `+`, §5.7); a filter bar with the §5.7 input/select styling — search input plus `Tipo`, `Categoría`, `Cuenta`, `Mes` native selects, collapsing to `grid-cols-2` below `md` (§7.2); the six-column table at `md+` and stacked rows below 768px (§5.6/§7.2) with the exact tokens (category icon `sm`, `AccountBadge`, `+` amounts in `#006C49`, `-` in `#171B26`, `tabular-nums`, `Pencil`/`Trash2` hover tints); a pagination footer ("Mostrando X–Y de Z movimientos", `Anterior`/`Siguiente`, 32px numbered pages with the active in `#4648D4`). The `TransactionForm` modal uses a Gasto/Ingreso toggle that drives the category options (US-07), an active-accounts select (options are names; the selected account's `EntityLogo` renders beside the select — native `<option>` cannot host SVGs), an amount input with the fixed `ARS $` prefix in `#64748B`, `<input type="date">` defaulting to today, a `maxLength` 140 description, client-side amount > 0 checking, and backend errors surfaced on the form. A delete confirmation modal, and an empty state with a direct CTA when no movements exist yet. Filter state is component state (`useState`) — URL sync is a recorded deferral. *Alternatives rejected*: a custom dropdown for accounts (over-engineering v1); date pickers libraries (no new deps).

## File Structure (target)

```
backend/
  alembic/versions/0004_transactions.py       # NEW — table, CHECKs, 4 compound indexes
  app/core/catalogs.py                        # MOD — DemoTransactionSeed + DEMO_TRANSACTIONS
  app/core/errors.py                          # MOD — transaction AppError factories (D3)
  app/main.py                                 # MOD — register transactions router
  app/models/__init__.py                      # MOD — export Transaction
  app/models/transaction.py                   # NEW — D1 model
  app/routers/accounts.py                     # MOD — real _has_history; 200 archive branch (D8)
  app/routers/categories.py                    # MOD — same, budgets seam left for 06
  app/routers/transactions.py                # NEW — D3–D6 endpoints + helpers
  app/schemas/transaction.py                  # NEW — D2/D5/D6 schemas
  app/services/balances.py                    # MOD — BR-08 aggregation body (D7)
  app/services/demo_seed.py                   # MOD — seed DEMO_TRANSACTIONS (D9)
  tests/conftest.py                           # MOD — FRESH_TABLES += transactions
  tests/test_transactions_api.py              # NEW — full coverage per the spec deltas
frontend/
  src/api/transactions.ts                     # NEW — types, key factory, hooks (D10)
  src/components/AccountSummaryCard.tsx       # NEW — extracted from Accounts.tsx (D12)
  src/lib/format.ts                           # MOD — formatTransactionDate (D11)
  src/pages/Accounts.tsx                      # MOD — shared card + archive notice (D8)
  src/pages/Categories.tsx                    # MOD — archive notice (D8)
  src/pages/Transactions.tsx                  # NEW — D12 screen
  src/routes.tsx                              # MOD — placeholder → Transactions
```

## Risks / Trade-offs

- [Balance aggregation runs on every accounts listing] → one indexed `GROUP BY` per call; fine at personal-finance scale, revisited when change 05 adds dashboard aggregates.
- [`month` and `date_from`/`date_to` sent together] → explicit `422` with a message naming the conflict, instead of silently picking a winner.
- [Demo history ages from its seed date] → accepted: dates are computed at seed time, so a fresh deployment always looks recent; a long-lived demo simply shows older months. Documented, not engineered around.
- [Filter state is lost on navigation] → accepted for v1 (URL sync is a recorded deferral); the month/type defaults make the common path cheap.
- [Nested display objects inflate list payloads] → bounded by `page_size ≤ 100`; rows gain self-sufficiency and archived-reference correctness in exchange.
- [`ILIKE` is case-insensitive but not accent-insensitive] → searching "cafe" will not find "Café"; accepted — accent folding would drag in an unaccent extension for marginal gain at v1.
- [Amount strings become JS numbers on the frontend] → safe for 12-digit ARS magnitudes (`< 2^53`); `formatARS` already consumes numbers.
- [Test truncation with a new FK-referencing table] → `transactions` joins `FRESH_TABLES` so per-test `TRUNCATE` stays consistent.

## Migration Plan

1. Ship migration `0004_transactions` (additive: creates the table with its CHECKs and indexes; `downgrade()` drops it) and the code that activates the seams — all behind existing function signatures, so deploy order is a single backend release: `alembic upgrade head`, then the new build.
2. The DELETE contract nuance: the archive branch (`200` + entity) was unreachable before this change — no transactions existed to give an entity history — so no client has ever depended on `204` there; the physical-delete path keeps its existing `204`. The SPA hooks ship in the same release and tolerate both branches.
3. `conftest.FRESH_TABLES` extends with `transactions` so the suite truncates the FK graph consistently.
4. Rollback: `alembic downgrade 0003_accounts_and_categories` drops the table; the prior code build restores the stubbed seams (balances revert to initial balances, deletes revert to always-physical).
