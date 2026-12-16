# SpendWise

Personal spending tracker: FastAPI + PostgreSQL backend, React + Vite + TypeScript + Tailwind CSS frontend.

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) (Docker Desktop on Windows/macOS)
- [uv](https://docs.astral.sh/uv/) (Python package/project manager)
- [pnpm](https://pnpm.io/) (with Node.js 20+)

## Cold start

Open three terminals at the repository root (commands are shown for the root unless noted).

**1. Create your local environment file:**

```sh
cp .env.example .env
```

**2. Start PostgreSQL:**

```sh
docker compose up -d
```

**3. Apply database migrations** (from `backend/`):

```sh
cd backend
uv sync
uv run alembic upgrade head
```

**4. Start the backend dev server** (from `backend/`):

```sh
cd backend
uv run uvicorn app.main:create_app --factory --reload --port 8000
```

**5. Start the frontend dev server** (from `frontend/`):

```sh
cd frontend
pnpm install
pnpm dev
```

## Verify the stack

| What | Where |
| --- | --- |
| Backend health check | <http://localhost:8000/health> → `{"status":"ok","database":"ok"}` |
| Frontend | <http://localhost:5173> |

## Project layout

```
backend/    FastAPI app (uv project) — app/ package, Alembic migrations, tests
frontend/   React + Vite + TypeScript + Tailwind CSS app (pnpm)
```

## Deployment

SpendWise deploys as three pieces — static frontend on Vercel, FastAPI backend on Render or Railway, PostgreSQL on Neon or Supabase. Everything is configured through environment variables: production secrets are injected on each host and **never committed to the repository** (`.env.example` carries clearly-marked dev-only values only).

### 1. Database (Neon or Supabase)

Create a PostgreSQL database and copy its **pooled** connection string in `postgresql+asyncpg://` form (both providers label it "pooled" / "connection pooler"):

```
postgresql+asyncpg://USER:PASSWORD@HOST:5432/DB
```

### 2. Backend (Render or Railway)

Create a service rooted at `backend/` and set:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | the pooled connection string above |
| `SECRET_KEY` | a long random secret, generated per environment |
| `CORS_ORIGINS` | the deployed frontend origin, e.g. `https://spendwise.vercel.app` (comma-separated list if several) |

Commands (both run from `backend/`, the uv project):

- **Start command:** `uv run uvicorn app.main:create_app --factory --host 0.0.0.0 --port $PORT`
- **Release step** (runs migrations on every deploy): `uv run alembic upgrade head`

Health check: `GET /health` → `{"status":"ok","database":"ok"}`.

### 3. Frontend (Vercel)

Import the repository and set **Root Directory** to `frontend` (build `pnpm build`, output `dist/`). `frontend/vercel.json` ships the SPA rewrite so client-side deep links resolve on hard loads.

Set one environment variable:

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | the backend's public origin **including the `/api` prefix**, e.g. `https://spendwise-api.onrender.com/api` |

Requests resolve as `${VITE_API_BASE_URL}${path}`; without the variable the client targets same-origin `/api`, which is exactly the local-dev behavior. The value is baked in at build time, so Vercel rebuilds on deploy pick up changes automatically.
