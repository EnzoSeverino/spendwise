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
