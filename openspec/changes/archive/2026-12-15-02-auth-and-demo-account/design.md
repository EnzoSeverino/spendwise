# Design

## Context

Change `01-project-setup-and-db` left a running skeleton: FastAPI app factory with CORS and a root-mounted `GET /health` (spec: stays public), SQLAlchemy 2.0 async engine + session dependency, Alembic with a single empty baseline `0001`, and a Vite + React 19 + Tailwind v4 frontend with a placeholder view. Feature routers were planned to mount under an `/api` prefix; this change adds the first one (auth). The users table is the first domain table, per the incremental-migration decision from change 01. Business rules BR-04/05/06/07 and user stories US-02/03/04 define the contract; the specs in this change turn them into deltas for `user-authentication` and `demo-account`.

## Goals / Non-Goals

**Goals:**

- A `users` table + auth core that changes 03–06 extend without rework: every later router reuses one `get_current_user` dependency for identity and isolation (BR-04).
- A demo mechanism that grows incrementally: the demo seed function owns "ensure demo user exists" now, and later changes extend the same function with accounts/categories/transactions/budgets as those models appear.
- A frontend session layer (routing, token handling, query-cache hygiene) that data screens plug into.
- The existing `health-check` spec requirement "public after route protection" stays satisfied — no auth logic may gate `/health`.

**Non-Goals:**

- Registration seeds (default categories + initial "Efectivo" account, BR-13) — change 03, when those tables exist.
- Demo data beyond the user row (accounts, transactions, budgets in ARS) — grows with changes 03–06.
- Refresh tokens, server-side sessions, password reset, email verification, login rate limiting — out of scope for v1 auth.
- The public landing page and final visual polish (`DESIGN.md` fidelity) — change 07.
- Frontend component tests — verification is via the dev server, matching change 01's approach.

## Decisions

**D1 — `users` table via revision `0002_users`, UUID primary keys.** Columns: `id` (UUID PK, `gen_random_uuid()` server default — built into PostgreSQL 13+), `email` (stored lowercase, unique index), `password_hash`, `full_name`, `is_demo` (boolean, default false), `created_at`/`updated_at`. Alternatives: integer identity (enumerable IDs; UUIDs add defense-in-depth next to BR-05's 404 policy), `citext` extension for case-insensitive email (extra extension for one column; normalizing to lowercase in code is enough).

**D2 — Password hashing with the `bcrypt` package directly, no passlib.** One `hash`/`verify` pair wraps `bcrypt.hashpw`/`checkpw`. Rationale: passlib is unmaintained and breaks with bcrypt ≥ 4.1, so wrapping it buys only risk. BR-06 allows bcrypt or Argon2; Argon2-cffi is the OWASP-preferred modern default, but bcrypt keeps the dependency surface minimal and the interface stays a two-function seam, so a later swap to Argon2 is trivial. Work factor: bcrypt default (12).

**D3 — JWT via PyJWT, HS256, short-lived access token only.** Claims: `sub` (user id as string), `email`, `is_demo`, `exp`; signed with a required `SECRET_KEY` setting and `ACCESS_TOKEN_EXPIRE_MINUTES` (default 60), both added to the committed `.env.example`. The `is_demo` claim lets the read-only guard decide without a DB round-trip. Alternatives: `python-jose` (unmaintained), RS256/asymmetric ( warranted only with multiple verifying services — not the case).

**D4 — Auth endpoints under `/api/auth/*`, JSON in/out.** `POST /api/auth/register` (201 + user + token), `POST /api/auth/login` (200 + user + token), `POST /api/auth/demo` (200 + demo user + token), `GET /api/auth/me` (protected). Responses use one envelope: `{"user": {...}, "access_token": ..., "token_type": "bearer"}`. Login accepts JSON (not the OAuth2 form encoding), so token handling uses `HTTPBearer(auto_error=False)` and the dependency raises its own 401s; `/health` remains mounted at the root, untouched by auth. Alternatives: separate `/api/users/*` resource routes (one capability, one router is clearer); OAuth2 password-form flow (Swagger nicety, not worth form-only schemas).

**D5 — `get_current_user` loads the user from the database.** The dependency verifies signature and expiry, then fetches the row by `sub`. Rationale: proves the account still exists, and gives later routers a real ORM `User` to filter ownership by (BR-04) — the token's `is_demo` claim is never trusted for identity. Failure modes (missing/malformed/expired token, unknown user) all raise `401`.

**D6 — One error contract with machine-readable codes.** `app/core/errors.py` defines handlers so every failure returns `{"code": ..., "message": ...}`: `VALIDATION_ERROR` (422), `EMAIL_ALREADY_REGISTERED` (409), `INVALID_CREDENTIALS` (401, message exactly "Email o contraseña incorrectos" — US-04 forbids revealing which field failed), `DEMO_READ_ONLY` (403, per BR-07), `UNAUTHORIZED` (401 elsewhere). The frontend maps `message` straight into form errors (spec: SPA session flows).

**D7 — Demo seed is a lazy, idempotent `get_or_create_demo_user()`.** `POST /api/auth/demo` calls it: a single SELECT for `is_demo = true`; create on miss with fixed email `demo@spendwise.app`, display name "Cuenta Demo", and a random never-usable bcrypt password (so the account is unreachable through `/auth/login`, per the `demo-account` spec). No Alembic data migration and no startup hook. Rationale: works on a fresh database and after `down -v` without seed scripts to remember; changes 03–06 extend this one function with their demo data as their models arrive. Alternative: data migration (runs once, awkward to extend idempotently across later changes); app-startup seeding (runs when the DB may be down and muddies boot).

**D8 — Read-only demo guard as an app-level middleware.** For `POST`/`PUT`/`PATCH`/`DELETE` requests under `/api` but outside `/api/auth`, decode the bearer token; if the `is_demo` claim is true, short-circuit with `403 {"code": "DEMO_READ_ONLY"}`. `GET`/`HEAD`/`OPTIONS` (CORS preflight) and non-`/api` paths pass through untouched; decode failures are ignored and left to `get_current_user`'s 401. Rationale: BR-07 phrases the rule globally ("any attempt"), so the guarantee must not depend on future routers remembering a dependency. Alternative: a per-router dependency (one forgotten `Depends` opens a write hole in the demo).

**D9 — Email handling via Pydantic `EmailStr`.** Adds the `email-validator` dependency; request schemas get `EmailStr` + `min_length=8` password validation, and the service normalizes email to lowercase before uniqueness checks and storage.

**D10 — Frontend: react-router-dom + TanStack Query, token in localStorage behind one module.** Routes: `/login`, `/register` (public), `/dashboard` (protected shell placeholder; the guard wrapper applies to every future internal route US-04 lists). An `auth` module owns the token in localStorage plus the current-user state; a `fetch` wrapper attaches `Authorization: Bearer …` to `/api` calls. TanStack Query wraps register/login/demo as mutations and provides the cache that logout clears (`queryClient.clear()`, US-04 verbatim); its provider is wired now so data screens in 03+ plug in without re-layout. Zustand stays out — nothing here needs shared UI state yet; it arrives with the dashboard screens. Vite dev proxy forwards `/api` → `http://localhost:8000` so the frontend calls relative paths (no hardcoded hosts, no CORS friction in dev). Auth screens use `DESIGN.md` palette basics (Inter, light, indigo `#6063EE` accents) and the demo notice follows its "Modo Demo" hint (`#E1E0FF`/`#2F2EBE`); real polish is change 07.

**D11 — Two test layers: no-DB unit tests + live-DB integration tests.** Unit (no database): JWT create/verify (valid, expired, forged) and the read-only middleware (demo claim blocks a dummy mutation route; GET and `/api/auth/*` pass) — possible because D8 reads the claim, not the DB. Integration (requires `docker compose up`): register/login/demo flows and `/auth/me` run over `httpx.AsyncClient` against the compose PostgreSQL with `alembic upgrade head` in a session fixture and `users` truncated between tests. This extends change 01's mocked-DB smoke style with real flows where mocking SQLAlchemy would test mocks, not behavior.

## File Structure (target)

```
backend/
  alembic/versions/0002_users.py
  app/
    core/
      config.py        # + SECRET_KEY, ACCESS_TOKEN_EXPIRE_MINUTES
      errors.py        # code+message error contract
      security.py      # hash/verify, JWT create/decode, get_current_user
    models/__init__.py
    models/user.py     # User ORM model
    schemas/user.py    # RegisterIn, LoginIn, UserOut, TokenEnvelope
    services/demo_seed.py  # get_or_create_demo_user()
    routers/auth.py    # /api/auth/register|login|demo|me
    main.py            # + auth router, + demo read-only middleware
  tests/
    test_auth_api.py   # integration: register/login/demo/me
    test_security.py   # unit: JWT
    test_demo_guard.py # unit: read-only middleware
frontend/src/
  api/client.ts        # fetch wrapper with auth header
  auth/store.tsx       # token + current user (localStorage-backed)
  routes.tsx           # /login /register /dashboard + guard
  pages/Login.tsx      # + "Probar Demo" button
  pages/Register.tsx
  pages/DashboardPlaceholder.tsx   # shell: banner, logout
  App.tsx / main.tsx   # router + QueryClientProvider
.env.example           # + SECRET_KEY, ACCESS_TOKEN_EXPIRE_MINUTES
```

## Risks / Trade-offs

- [Bearer token in localStorage is XSS-exfiltratable] → accepted for v1 (portfolio scope): short expiry, no refresh token, no sensitive third-party sessions; revisited at deploy prep (change 07) where httpOnly cookies + CSRF handling would be the upgrade.
- [Global middleware decoding tokens duplicates auth logic] → one shared decode helper in `core/security.py`; the middleware treats every decode failure as "not demo, pass on" and lets `get_current_user` own 401s — no double error handling.
- [Integration tests require the compose database] → same prerequisite style as change 01's documented live verification; the tests fail fast with a clear message when PostgreSQL is down.
- [A committed dev `SECRET_KEY` in `.env.example`] → labeled dev-only; production platforms inject real values (deploy prep in change 07), and `Settings` requires the variable so a missing key fails loudly rather than silently signing with a default.
- [Only `/dashboard` exists of US-04's internal routes] → the guard is a wrapper component, so `/transactions`, `/accounts`, `/budgets`, `/categories` inherit it for free as they appear in changes 03–06.
- [Middleware runs on every mutation request, including anonymous ones] → a cheap claim decode on a tiny fraction of traffic; negligible at this scale.

## Migration Plan

Additive: `uv run alembic upgrade head` applies `0002_users` (rollback: `alembic downgrade -1`). No existing data or consumers are affected — nothing reads `/api` yet, and `/health` behavior is unchanged. Frontend cutover is a route swap from the change-01 placeholder view. Full rollback is `git revert` plus `alembic downgrade -1`; local demo state is disposable (the demo user is re-created lazily on first use, D7).
