# SpendWise Backend

REST API for SpendWise built with **FastAPI**, **SQLAlchemy 2 (Async)**, **PostgreSQL 17**, **Alembic**, **PyJWT**, and **bcrypt**, managed with **uv**.

---

## Architecture (Clean Architecture)

Dependencies point inward so core business rules stay decoupled from FastAPI and SQLAlchemy:

```text
app/
  core/
    config.py           Pydantic Settings loaded from root .env or env vars
    security.py         Pure bcrypt hashing and HS256 JWT encode/decode helpers
  domain/               ZERO FastAPI or SQLAlchemy imports
    catalogs.py         Icon keys, color regex, starter & demo seed catalogs
    dates.py            Calendar month-window math and Argentina (UTC-3) today
    errors.py           AppError + domain error factories (uses http.HTTPStatus)
    installments.py     Installment split math with remainder allocation
  application/          Use-cases orchestrating domain rules & AsyncSession
    accounts.py         CRUD, computed balances, currency immutability, soft-archive
    auth.py             Register, login, demo, Google OAuth, profile & password
    balances.py         Derived account balance aggregation
    budgets.py          Monthly budgets, live spent calculation, copy-previous
    categories.py       CRUD with safe soft-archiving when referenced
    dashboard.py        KPIs, 6-month evolution, category donut, automated insights
    demo_seed.py        Idempotent demo account & multi-month seed generator
    goals.py            Savings goals, pace suggestions, deposit/withdraw ledger
    rates.py            USD rates use-case wrapper
    recurring.py        Recurring rules, toggle, run, idempotent materialization
    refresh_tokens.py   SHA-256 hashed refresh token issue/rotate/revoke lifecycle
    transactions.py     Filtered pagination, CSV export, single & installment writes
    user_seed.py        Starter categories & account seeded atomically on signup
  infrastructure/
    db/
      session.py        Async engine, SessionLocal, get_session, check_database
      models/           Declarative Base + 8 SQLAlchemy ORM models
    external/
      google_oauth.py   Google tokeninfo ID-token verifier
      rates_client.py   dolarapi.com HTTP client with 15-min in-memory TTL cache
  presentation/
    routers/            Thin HTTP routers (zero SQLAlchemy queries)
    schemas/            Pydantic v2 request/response contracts
    cookies.py          HttpOnly refresh cookie & CSRF origin/header checks
    dependencies.py     get_current_user bearer-token FastAPI dependency
    error_handlers.py   Uniform {"code", "message"} error envelope handlers
  main.py               App factory, demo_read_only_guard middleware, router wiring
```

---

## API Modules

All `/api/*` routes (except public auth endpoints) require `Authorization: Bearer <access_token>`. Mutating requests from demo tokens are rejected by `demo_read_only_guard` with `403 DEMO_READ_ONLY`.

| Prefix | Tag | Responsibility |
| --- | --- | --- |
| `/health` | — | Database connectivity probe (`200` / `503`) |
| `/api/auth` | `auth` | Register, login, demo, refresh cookie rotation, logout, Google OAuth, `/me`, password |
| `/api/accounts` | `accounts` | Account CRUD with derived balances and archive-on-history (`200` vs `204`) |
| `/api/categories` | `categories` | Expense/income category CRUD with archive-on-history |
| `/api/transactions` | `transactions` | Paginated filtering, single/installment creation, updates, single/group delete, CSV export |
| `/api/budgets` | `budgets` | Monthly limits with live progress, alerts (`ok`/`warning`/`exceeded`), copy-previous |
| `/api/dashboard` | `dashboard` | KPIs, 6-month evolution, expenses by category, automated insights |
| `/api/goals` | `goals` | Savings goals CRUD and contribution ledger |
| `/api/recurring` | `recurring` | Recurring rule CRUD, pause/resume toggle, manual run, due materialization |
| `/api/rates` | `rates` | Live USD Oficial, MEP, and Blue quotes |

Interactive API documentation is available at `http://localhost:8000/docs` when running locally.

---

## Local Commands

Run from `backend/`:

```sh
# Install dependencies
uv sync

# Apply Alembic migrations (requires PostgreSQL running via `docker compose up -d` at repo root)
uv run alembic upgrade head

# Start dev server with auto-reload
uv run uvicorn app.main:create_app --factory --reload --port 8000

# Lint
uv run ruff check .

# Unit tests (no database required)
uv run pytest tests/test_domain.py tests/test_security.py tests/test_demo_guard.py tests/test_rates.py tests/test_health.py

# Full integration test suite (requires local Compose PostgreSQL)
uv run pytest
```

> **Safety guard:** Integration test fixtures in `tests/conftest.py` run `alembic upgrade head` and `TRUNCATE` tables, and explicitly refuse to run unless `DATABASE_URL` points to `localhost`, `127.0.0.1`, or `::1`.

---

## Environment Variables

Loaded from the repository root `.env` (or real process environment in production). See [`.env.example`](../.env.example).

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | *(required)* | Async connection string (`postgresql+asyncpg://...`) |
| `SECRET_KEY` | *(required)* | Signing secret for HS256 JWT access tokens |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed origins |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Access token TTL in minutes |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `30` | Refresh token TTL in days |
| `COOKIE_SECURE` | `false` | Set `true` on HTTPS production (`Secure; SameSite=None` + `X-Requested-With: fetch`) |
| `GOOGLE_CLIENT_ID` | `None` | Optional Google OAuth Web Client ID |
