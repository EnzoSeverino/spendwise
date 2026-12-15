# Design

## Context

Greenfield repository: SpendWise has docs (`docs/product-brief.md`, `docs/business-rules.md`, `docs/user-stories.md`, `DESIGN.md`) and an initialized `openspec/` workspace, but no code. The product brief fixes the stack (FastAPI, SQLAlchemy async, Alembic, PostgreSQL; Vite + React + TS + Tailwind) and this change is the first entry of its SDD roadmap. Per the proposal and the user's scope decision, this change ships **infrastructure only**: an empty Alembic baseline — domain tables arrive with changes 02–06.

## Goals / Non-Goals

**Goals:**

- A contributor can cold-start PostgreSQL + backend + frontend from a clean checkout using only the root README.
- A backend skeleton that changes 02–07 extend without rework: app factory, settings, DB session wiring, router mounting, health endpoint that stays public.
- A frontend skeleton that later changes extend without re-scaffolding.

**Non-Goals:**

- Domain tables/models (users, accounts, categories, transactions, budgets) — changes 02–06.
- Auth, seeds, CRUD, any UI screen, design tokens (`DESIGN.md` implementation) — later changes.
- CI pipeline and deploy configuration — change 07.
- Containerizing the backend or frontend — local dev containers only PostgreSQL; deploy targets (Render/Railway, Vercel) are managed later.

## Decisions

**D1 — Monorepo layout, no meta-tooling.** Root holds `docker-compose.yml`, `README.md`, `.gitignore`; `backend/` and `frontend/` are self-contained apps with their own manifests and run commands. Alternatives: Nx/Turborepo (overkill for two apps), separate repos (breaks the "portfolio monorepo" goal).

**D2 — Backend tooling: `uv`, Python 3.12, `ruff`.** Fast dependency resolution and lockfile (`uv.lock`) with a `pyproject.toml`; ruff covers lint + format so we avoid a config zoo. Alternatives: Poetry (slower), pip-tools (manual sync). Python 3.12 over 3.13+ for maximum library compatibility at this foundation stage.

**D3 — App factory + routers; `/health` outside the API prefix.** `app/main.py` exposes `create_app()` (FastAPI instance, CORS middleware, router mounting). `/health` is mounted at the root path; future feature routers (changes 02+) mount under an `/api` prefix. Rationale: deploy platforms and humans probe `/health`; the spec requires it to stay public when auth arrives (see `specs/health-check/spec.md`).

**D4 — SQLAlchemy 2.0 async with `asyncpg`.** Single async engine built from settings; session factory exposed as a FastAPI dependency. Alternatives: `psycopg` 3 async (equally valid; `asyncpg` is the FastAPI-ecosystem default and slightly faster for this use case).

**D5 — Configuration via `pydantic-settings`, single root `.env`.** A `Settings` class reads `DATABASE_URL`, `CORS_ORIGINS`, and friends from environment/`.env`. A single **root-level** `.env` serves both Docker Compose (which reads it automatically) and the backend, so there is exactly one place to configure local values. `.env` is gitignored; root `.env.example` is committed and is the single source of required variables, with defaults that make a straight copy "just work" (spec: *Environment-based backend configuration*). The backend locates the root `.env` relative to the package so it resolves regardless of the working directory it is launched from; in production (Render/Railway) real environment variables are set and the file's absence is ignored.

**D6 — `/health` response shape and semantics.** Handler runs `SELECT 1` on the engine with a short timeout: `200` + `{"status": "ok", "database": "ok"}` on success; `503` + `{"status": "error", "database": "error"}` on any connection failure, catching all DB exceptions so the process never crashes (spec scenarios: *Database reachable* / *Database unreachable*).

**D7 — Alembic async template, one empty baseline revision.** `alembic init` with the async template under `backend/alembic/`; `env.py` pulls the URL from the same `Settings` (single source of truth) and uses the standard `run_sync` pattern. Ship exactly one revision `0001_baseline` with empty `upgrade()`/`downgrade()` so `alembic upgrade head` demonstrably applies and the pipeline is proven — while creating zero domain tables (spec: *Baseline contains no domain tables*). No autogenerate wiring yet (no models exist).

**D8 — Docker Compose with `postgres:17`.** One service, credentials/db name/port driven by `.env` (host port configurable to dodge 5432 conflicts on Windows), named volume for persistence. 17 over 18: mature image with broad managed-provider parity for the future Neon/Supabase production DB.

**D9 — Frontend: Vite `react-ts` template, `pnpm`, Tailwind CSS v4 via `@tailwindcss/vite`.** CSS-first configuration (no `tailwind.config.js`); `DESIGN.md` tokens will be expressed as a v4 `@theme` in change 07, so adopting v4 now avoids a mid-project migration. Placeholder `App.tsx` only. TanStack Query/Form, Zustand, Recharts are NOT installed now — each later change adds its own dependencies.

**D10 — Backend smoke tests with mocked DB.** `pytest` + `httpx.AsyncClient` for `/health` with the DB check monkeypatched (both ok and failure branches), so unit tests don't require a live database. The live-database path is covered by the documented cold-start verification (compose up → `alembic upgrade head` → run server → probe `/health`). No frontend tests in this change (nothing beyond scaffold boot to test).

## File Structure (target)

```
backend/
  pyproject.toml          # uv-managed deps + ruff config
  alembic.ini
  alembic/
    env.py                 # async template, reads Settings
    versions/0001_baseline.py
  app/
    main.py                # create_app(), CORS, router mounting
    core/
      config.py            # Settings (pydantic-settings)
      db.py                # async engine + session factory
    routers/health.py      # GET /health
  tests/test_health.py
frontend/
  package.json             # pnpm
  vite.config.ts           # + @tailwindcss/vite plugin
  index.html
  src/
    main.tsx
    App.tsx                # placeholder view
    index.css              # Tailwind v4 entry
docker-compose.yml         # postgres:17, env-driven, named volume
.env.example               # committed; copied to .env (gitignored)
README.md                  # cold-start instructions
.gitignore                 # .env, .venv, node_modules, __pycache__
```

## Risks / Trade-offs

- [Async Alembic has template boilerplate (`run_sync`) that is easy to mis-wire] → use the official async template; a task explicitly verifies `alembic upgrade head` against the fresh compose database.
- [Docker Desktop is a hard prerequisite on Windows] → README lists it up front; only PostgreSQL is containerized, keeping the prerequisite surface minimal.
- [Port 5432 may be occupied locally] → host port comes from `.env` (e.g. `POSTGRES_PORT=5433`), and `DATABASE_URL` follows it.
- [`/health` opens a DB connection per request] → negligible at MVP probe rates; acceptable trade-off for a truthful readiness signal.
- [Two toolchains (uv + pnpm) in one repo] → root README is the single entry point; each app stays independently runnable (spec: *Monorepo layout*).
- [Tailwind v4 differs from most v3 tutorials] → `DESIGN.md` implementation (change 07) will use `@theme`; choosing v4 now removes a future migration.

## Migration Plan

Greenfield — there is nothing to migrate. Bring-up order: `docker compose up -d` → copy `.env.example` → `alembic upgrade head` → `uvicorn` dev server → `pnpm dev`. Rollback is `git revert` (or deleting the new directories); the compose volume can be removed with `docker compose down -v`.
