# SpendWise

**Full-stack multi-currency personal finance tracker** designed for real-world ARS & USD budgeting, installment purchases, recurring expenses, savings goals, and automated monthly insights.

Built with **FastAPI + SQLAlchemy 2 Async + PostgreSQL 17** on the backend and **React 19 + TypeScript + Vite 8 + Tailwind CSS v4** on the frontend, structured with **Clean Architecture, Feature-First organization, and Atomic UI**.

<!-- Add your deployed URL and screenshots here -->
> **Live Demo:** _Coming soon — add your Vercel URL here._  
> SpendWise includes a **one-click read-only Demo Mode** preloaded with multi-month ARS/USD accounts, transactions, budgets, recurring rules, and savings goals so reviewers can explore the full experience without creating an account.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3.12, FastAPI, SQLAlchemy 2 (Async), PostgreSQL 17, Alembic, Pydantic Settings, PyJWT, bcrypt |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Query v5, React Router v7, Recharts, Lucide React |
| **Tooling & QA** | `uv`, Ruff, Pytest (`pytest-asyncio`, `httpx`), `pnpm`, Oxlint |
| **Deployment** | Vercel (Frontend + Analytics), Render / Railway (Backend), Neon / Supabase (PostgreSQL), Docker Compose (local DB) |

---

## Core Features

- **Multi-Currency Accounts & Live FX:** Manage cash, bank, wallet, and card accounts in ARS and USD with entity icons, same-currency internal transfers, and live consolidated net worth using **Oficial, MEP, and Blue** USD rates (cached with stale-while-error fallback).
- **Transactions, Installments & Export:** Search, paginate, and filter by type, category, account, month, date range, and currency; create monthly **installment purchases** with exact remainder allocation; export filtered movements to **formula-safe CSV**.
- **Budgets with Alerts:** Set monthly expense limits per category in ARS or USD with live progress computed from actual movements, **80% / 100%** threshold alerts, and one-click **copy from previous month**.
- **Savings Goals:** Track targets with progress percentages, target dates, suggested monthly pace, and full deposit/withdrawal contribution history.
- **Recurring Rules:** Manage weekly, biweekly, monthly, and yearly subscriptions or fixed incomes with pause/resume, manual run, and **idempotent due-date materialization**.
- **Dashboard & Automated Insights:** Monthly KPI cards with period-over-period variations, 6-month income-vs-expense evolution chart, category distribution donut chart, and automated spending signals.
- **Privacy & UX:** One-click amount masking across the app, keyboard shortcut (`N` for new transaction), accessible modal focus trapping, responsive mobile drawer, and cold-start loading hints.

---

## Architecture & Engineering Highlights

This codebase was refactored specifically to demonstrate maintainable, production-minded architecture without over-engineering:

### Backend — Clean Architecture
Strict inward dependency boundaries keep business rules testable and independent of web/ORM frameworks:
- **`domain/`**: Pure Python error factories (`http.HTTPStatus`), catalogs, calendar/month-window helpers, and installment-splitting rules (**zero FastAPI or SQLAlchemy imports**).
- **`application/`**: Focused use-cases orchestrating domain logic and database sessions (`accounts`, `auth`, `balances`, `budgets`, `categories`, `dashboard`, `goals`, `rates`, `recurring`, `refresh_tokens`, `transactions`).
- **`infrastructure/`**: Async SQLAlchemy engine/session, ORM models, and external HTTP integrations (`google_oauth`, `rates_client` with TTL cache).
- **`presentation/`**: Thin HTTP routers (zero SQLAlchemy queries), Pydantic v2 schemas, auth dependencies, error handlers, and cookie/CSRF helpers.

### Frontend — Feature-First + Clean Architecture + Atomic UI
- **`shared/ui/`**: Pure **Atomic Design** system split into `atoms/`, `molecules/`, and `organisms/` with zero imports from `features/` or `app/`.
- **`features/<domain>/`**: 10 self-contained domain modules (`accounts`, `auth`, `budgets`, `categories`, `dashboard`, `goals`, `landing`, `rates`, `recurring`, `transactions`), each layered as `domain/ → infrastructure/ → application/ → components/ → pages/`.
- **Clean boundaries & tooling**: `@/` path alias, decoupled token storage (zero circular dependencies between HTTP client and auth provider), and **`oxlint` passing with 0 errors and 0 warnings**.

### Financial & Data Integrity
- **Derived state as source of truth:** Account balances and budget spent amounts are always computed from transactions using `Decimal` precision (never stored redundantly, so edits/deletes cannot drift).
- **Safe archiving:** Deleting accounts or categories that have historical movements/budgets/rules archives them (`200 OK`) instead of breaking referential integrity; unused ones are physically deleted (`204 No Content`).
- **Concurrency safety:** Row-level `FOR UPDATE` locking on goal withdrawals, recurring rule runs/materialization (`SKIP LOCKED`), and account currency checks.

### Security Hardening
- **Session lifecycle:** Short-lived HS256 JWT access tokens paired with **HttpOnly refresh-token rotation and reuse detection** (revokes all user sessions on token replay).
- **Multi-tab refresh coordination:** Frontend uses the **Web Locks API** (`spendwise-auth-refresh`) to prevent concurrent refresh races across browser tabs.
- **Auth & CSRF protection:** `Origin` allowlist + custom header checks on cookie endpoints, timing-safe bcrypt verification using a dummy hash on unknown/demo emails, and Google OAuth ID-token verification.
- **Demo isolation & export safety:** HTTP middleware enforces read-only access for demo tokens (registered before `CORSMiddleware` so error responses still carry CORS headers), and CSV exports neutralize spreadsheet formula injection.

---

## Project Layout

```text
spendwise/
  backend/                  See backend/README.md
    alembic/                Database migrations (0001–0012)
    app/
      core/                 Settings and pure crypto/JWT primitives
      domain/               Framework-free rules, catalogs, dates, errors
      application/          Use-cases and business orchestration
      infrastructure/       Async SQLAlchemy engine/models & external clients
      presentation/         Thin HTTP routers, schemas, cookies, auth deps
      main.py               FastAPI app factory and middleware wiring
    tests/                  Unit & live-DB integration test suites
  frontend/                 See frontend/README.md
    src/
      app/                  App root, QueryClient, router, AppLayout shell
      shared/               HTTP client, token storage, query keys, privacy, Atomic UI
      features/             Feature-first domain modules (10 domains)
  docs/                     Product brief, business rules, and user stories
  docker-compose.yml        Local PostgreSQL 17 service
```

For layer rules, endpoints, and package-specific commands, see **[backend/README.md](backend/README.md)** and **[frontend/README.md](frontend/README.md)**.

---

## Local Development

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/) (Desktop on Windows/macOS)
- [uv](https://docs.astral.sh/uv/) (Python 3.12+)
- [pnpm](https://pnpm.io/) (Node.js 20+)

### Quick Start

```sh
# 1. Configure local environment
cp .env.example .env

# 2. Start PostgreSQL 17
docker compose up -d

# 3. Install backend deps, migrate DB, and start API (http://localhost:8000)
cd backend
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:create_app --factory --reload --port 8000
```

In a second terminal:

```sh
# 4. Install frontend deps and start Vite dev server (http://localhost:5173)
cd frontend
pnpm install
pnpm dev
```

Verify the stack:
- Backend health check: <http://localhost:8000/health> → `{"status":"ok","database":"ok"}`
- OpenAPI docs: <http://localhost:8000/docs>
- Frontend: <http://localhost:5173>

### Verification & Tests

```sh
# Backend lint & unit tests (no DB required)
cd backend
uv run ruff check .
uv run pytest tests/test_domain.py tests/test_security.py tests/test_demo_guard.py tests/test_rates.py tests/test_health.py

# Backend full integration suite (requires running Docker PostgreSQL)
uv run pytest

# Frontend type-check, build, and lint
cd ../frontend
pnpm build
pnpm lint
```

---

## Deployment

SpendWise deploys as three services configured exclusively via environment variables (never commit production secrets):

### 1. Database (Neon or Supabase)
Create a PostgreSQL database and copy its **pooled** connection string using the `postgresql+asyncpg://` driver.

### 2. Backend (Render or Railway)
Root directory: `backend/`

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Pooled `postgresql+asyncpg://` connection string |
| `SECRET_KEY` | Strong random secret generated per environment |
| `CORS_ORIGINS` | Deployed frontend origin(s), comma-separated (e.g. `https://spendwise.vercel.app`) |
| `COOKIE_SECURE` | `true` in HTTPS production (enables `Secure; SameSite=None` refresh cookies) |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Refresh token lifetime in days (default `30`) |
| `GOOGLE_CLIENT_ID` | Optional Google OAuth Web Client ID |

- **Release command:** `uv run alembic upgrade head`
- **Start command:** `uv run uvicorn app.main:create_app --factory --host 0.0.0.0 --port $PORT`
- **Health check:** `GET /health`

### 3. Frontend (Vercel)
Root directory: `frontend/` (build: `pnpm build`, output: `dist/`). `frontend/vercel.json` handles SPA rewrites for deep links.

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Backend public origin **including `/api`**, e.g. `https://spendwise-api.onrender.com/api` |
| `VITE_GOOGLE_CLIENT_ID` | Optional — must match backend `GOOGLE_CLIENT_ID` to enable Google Sign-In |
