# Deployment Specification

## Purpose

The repository's deployability: the configuration surface and documented procedure needed to take SpendWise from a clean checkout to a live stack on the product brief's host matrix — without code changes and without ever committing a production secret.

## Requirements

### Requirement: Configurable production endpoints

The frontend SHALL resolve its API base URL from a build-time environment variable, defaulting to the same-origin `/api` so local development is unchanged, and the backend SHALL keep reading its database URL, JWT secret, and allowed CORS origins from environment variables, so pointing each app at a production host requires configuration only.

#### Scenario: Local development is unchanged

- **WHEN** the frontend is built without an API base variable
- **THEN** every request targets the same-origin `/api` exactly as before this change

#### Scenario: A remote API is configured

- **WHEN** the frontend is built with the API base variable set to the backend's public origin
- **THEN** every API request targets that origin

#### Scenario: CORS follows configuration

- **WHEN** the backend's allowed-origins variable lists the deployed frontend's origin
- **THEN** requests from the deployed frontend origin are accepted by the backend

### Requirement: Static hosting serves the SPA fallback

The repository SHALL ship static-hosting configuration that serves the application shell for any request that matches no built asset, so client-side deep links survive a hard load on the static host.

#### Scenario: A deep link hard-load serves the app

- **WHEN** a visitor hard-loads a client-side path such as `/budgets` on the static host
- **THEN** the host serves the application shell and the SPA router takes over instead of the host answering `404`

#### Scenario: Built assets still serve directly

- **WHEN** the host receives a request for an existing built asset
- **THEN** the asset itself is served, not the application shell

### Requirement: Documented deployment procedure

The repository SHALL document how to deploy the stack to the product brief's host matrix — frontend on Vercel, backend on Render or Railway, database on Neon or Supabase — covering each host's setup, every required environment variable, and the release step that applies database migrations.

#### Scenario: A reader can follow the guide

- **WHEN** a contributor opens the README's deployment section
- **THEN** they find the host matrix, each host's setup steps, the full environment-variable list, and the migration command to run on release

#### Scenario: Secrets stay out of the repository

- **WHEN** the guide is followed
- **THEN** production secrets are injected as environment variables on each host, and the committed example file carries only clearly-marked dev-only values
