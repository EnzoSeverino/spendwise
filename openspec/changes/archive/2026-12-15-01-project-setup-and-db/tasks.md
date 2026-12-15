# Tasks

## 1. Repo foundation and local PostgreSQL

- [x] 1.1 Create root `.gitignore` covering `.env`, `.venv/`, `__pycache__/`, `.pytest_cache/`, `.ruff_cache/`, `node_modules/`, and `dist/`; verify with `git check-ignore` on a scratch `.env` file
- [x] 1.2 Create root `.env.example` with `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, and `DATABASE_URL` (values consistent with the Compose service), copy it to `.env`, and verify `docker compose config` resolves all variables without warnings
- [x] 1.3 Create `docker-compose.yml` with a `postgres:17` service (credentials, db name, and host port from `.env`; named volume `spendwise_pgdata`; `pg_isready` healthcheck); verify `docker compose up -d` starts the container and `docker compose ps` reports it healthy

## 2. Backend skeleton and health endpoint

- [x] 2.1 Initialize `backend/` as a `uv` project (Python 3.12) with `fastapi`, `uvicorn[standard]`, `sqlalchemy[asyncio]`, `asyncpg`, `alembic`, and `pydantic-settings`, plus a minimal `ruff` configuration; verify `uv sync` completes and `uv.lock` is created
- [x] 2.2 Create `app/core/config.py` with a `Settings` class (pydantic-settings) reading `DATABASE_URL` and `CORS_ORIGINS` (default `http://localhost:5173`) from the root `.env` or real environment variables; verify with a one-off `uv run python` command that prints the resolved settings from the root `.env`
- [x] 2.3 Create `app/core/db.py` with the async engine and session factory built from `Settings`; verify with a one-off script that the engine URL matches the configured `DATABASE_URL`
- [x] 2.4 Create `app/main.py` (`create_app()` factory with CORS middleware and router mounting) and `app/routers/health.py` exposing `GET /health` (SELECT 1 ping → `200 {"status": "ok", "database": "ok"}`, any DB failure → `503 {"status": "error", "database": "error"}` without crashing); verify by starting `uvicorn` with the Compose database up and `curl`-ing `http://localhost:8000/health` for a `200` response
- [x] 2.5 Add `pytest` + `httpx` dev dependencies and `tests/test_health.py` covering the three spec behaviors (anonymous request allowed, DB reachable → 200, DB unreachable → 503) with the DB check monkeypatched; verify `uv run pytest` passes and `uv run ruff check` is clean

## 3. Alembic baseline

- [x] 3.1 Initialize Alembic in `backend/` using the async template, wire `alembic/env.py` to read the URL from `Settings`, and add a single empty revision `0001_baseline`; verify `uv run alembic upgrade head` succeeds against the fresh Compose database and `uv run alembic current` reports `0001_baseline`
- [x] 3.2 Verify the baseline creates no domain tables by listing tables in the Compose database (e.g. `docker compose exec db psql -U $POSTGRES_USER -d $POSTGRES_DB -c '\dt'`) and confirming only `alembic_version` exists

## 4. Frontend scaffold

- [x] 4.1 Scaffold `frontend/` from the Vite `react-ts` template with `pnpm`, add Tailwind CSS v4 via `@tailwindcss/vite` and the `@import "tailwindcss"` entry in `src/index.css`; verify `pnpm install` and `pnpm dev` serve the template page
- [x] 4.2 Replace the template view with a minimal SpendWise placeholder `App.tsx` styled with Tailwind; verify the dev server renders it with styles applied and no browser console errors

## 5. Cold-start integration and documentation

- [x] 5.1 Write the root `README.md` cold-start section (prerequisites: Docker, uv, pnpm; steps: copy `.env.example` → `docker compose up -d` → `alembic upgrade head` → backend dev server → `pnpm dev`; where to check `/health`); verify each documented command runs exactly as written from a clean state (fresh venv, fresh `node_modules`, recreated volume)
- [x] 5.2 Run the end-to-end verification of the spec scenarios: with the database up, `GET /health` returns `200 {"status": "ok", "database": "ok"}`; after `docker compose stop`, `GET /health` returns `503` with `database: "error"` while the backend keeps running; the frontend placeholder loads at its dev URL

## Workflow follow-up

- Review the plan, then implement via the apply workflow (`/opsx:apply 01-project-setup-and-db`).
- After implementation is complete and verified, archive the change (`/opsx:archive 01-project-setup-and-db`) so the delta specs sync into `openspec/specs/`.
