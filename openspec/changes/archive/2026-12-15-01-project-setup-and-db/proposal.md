# Proposal

## Why

SpendWise has complete product, business-rule, and design documentation but zero code. Every subsequent roadmap change (`02-auth-and-demo-account` through `07-landing-page-and-polish`) needs a working foundation to build on: a monorepo, a running PostgreSQL, migration tooling, and a health endpoint that deploy platforms (Render/Railway) can verify. This change lays that foundation.

## What Changes

- Establish the monorepo layout: `backend/` (Python + FastAPI) and `frontend/` (React + Vite + TypeScript + Tailwind CSS).
- Scaffold the FastAPI application with an app factory, async SQLAlchemy engine wired to a `DATABASE_URL` setting, and environment-based configuration (Pydantic Settings, `.env` support).
- Expose an unauthenticated `GET /health` endpoint that reports service and database connectivity status.
- Initialize Alembic inside `backend/` configured for the async engine, with an empty baseline migration only — **no domain tables in this change** (users, accounts, categories, transactions, budgets arrive with changes 02–06).
- Add Docker Compose with a PostgreSQL service for local development.
- Scaffold the frontend with Vite + React + TypeScript + Tailwind CSS and a running dev server (no screens or design tokens yet; UI arrives in later changes).
- Add root-level run instructions (README) so a new contributor can start the full stack locally.

## Capabilities

### New Capabilities

- `health-check`: Liveness/readiness HTTP endpoint for the backend service, usable by humans and deploy platforms to confirm the API and its database connection are up.
- `development-environment`: Reproducible local development stack — monorepo layout, Docker Compose PostgreSQL, Alembic migration tooling, and environment-based configuration.

### Modified Capabilities

(none — no existing specs)

## Impact

- **New code only** (greenfield): creates `backend/`, `frontend/`, `docker-compose.yml`, `.env.example`, and updates the root README.
- **Dependencies introduced**: FastAPI, SQLAlchemy (async), Alembic, Pydantic Settings, async PostgreSQL driver (backend); React, Vite, TypeScript, Tailwind CSS (frontend).
- **No breaking changes**: nothing exists to break.
- **Explicitly out of scope**: domain tables/entities, auth, seeds, CRUD, UI screens, design tokens, and deploy pipelines.
