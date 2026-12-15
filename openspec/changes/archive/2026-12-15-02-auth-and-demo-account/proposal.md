# Proposal

## Why

Change `01-project-setup-and-db` delivered infrastructure only (monorepo, PostgreSQL, empty Alembic baseline). Every remaining roadmap change depends on a user identity: `accounts`, `categories`, `transactions`, and `budgets` are all owned by a `user_id` filtered from an authenticated JWT (BR-04), and the product brief's headline onboarding flow — register, log in, or explore a 1-click demo — is unusable without it. This change introduces that identity layer.

## What Changes

- Add the `users` table via a new Alembic revision (`0002_users`): unique lowercased email, bcrypt password hash, full name, `is_demo` flag, and timestamps. This is the first domain table, per the incremental-migration decision from change 01.
- Add the auth API under the `/api` prefix: `POST /api/auth/register` (email format + password-length validation, `409` on duplicate email, auto-issues a session token), `POST /api/auth/login` (generic `401` that never reveals whether the email exists), `GET /api/auth/me` (token-protected profile), and `POST /api/auth/demo` — a public, credential-free endpoint that idempotently ensures the demo user exists and issues a token for it (BR-07).
- Add the JWT security core: tokens signed with a configured `SECRET_KEY` and expiration (BR-06), and a `get_current_user` dependency that protected routes in this and later changes reuse. `GET /health` stays public, satisfying the existing `health-check` spec's "public after route protection" requirement.
- Enforce the demo account's read-only mode globally: a backend guard returns `403` with error code `DEMO_READ_ONLY` for any authenticated demo mutation (`POST`/`PUT`/`PATCH`/`DELETE`) outside `/auth/*` (BR-07), while `GET`/`OPTIONS` pass through.
- Build the frontend auth slice: login and register screens, a "Probar Demo" entry point, an SPA route guard that redirects anonymous visitors to `/login` on internal routes, logout that clears the token and the TanStack Query cache (US-04), and a protected app shell with a placeholder dashboard and a read-only demo banner inviting the visitor to create a free account (US-02).
- Scope deferrals, recorded deliberately: the registration seed (default categories + initial "Efectivo" account, BR-13) moves to change 03, when those tables exist; the demo user's realistic data (accounts, transactions, budgets) grows incrementally with changes 03–06 — in this change the demo seed creates only the demo user row.

## Capabilities

### New Capabilities

- `user-authentication`: Email/password registration and login, JWT-based access to protected resources, current-user identification, and the SPA session behaviors around them (forms, route guards, logout).
- `demo-account`: Credential-free one-click access to the shared demo user, and the demo's enforced read-only mode, including its visible UI notice.

### Modified Capabilities

(none — the existing `health-check` requirement that `/health` stay public is implemented, not changed; `development-environment` requirements remain satisfied, with `SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES` added to the committed `.env.example` per its environment-based configuration requirement.)

## Impact

- **Backend**: new dependencies (`pyjwt`, `bcrypt`, `email-validator`; dev: `pytest-asyncio`); new `users` model + `0002_users` migration; `app/core/security.py` (hashing, JWT), `app/core/errors.py` (error contract), `app/routers/auth.py`, a demo-seed service, the demo read-only guard, and integration tests against the Compose PostgreSQL.
- **Frontend**: new dependencies `react-router-dom` and `@tanstack/react-query`; new routes (`/login`, `/register`, protected `/dashboard` shell placeholder) replacing the change-01 placeholder view.
- **Configuration**: `.env.example` gains `SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES` (copied to `.env` for local dev; real values in production).
- **No breaking changes**: nothing consumes `/api` yet, and `/health` behavior is unchanged.
