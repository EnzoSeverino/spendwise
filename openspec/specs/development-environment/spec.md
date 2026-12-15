# Development Environment Specification

## Purpose

Defines a reproducible local development stack for SpendWise so any contributor can start PostgreSQL, the backend, and the frontend from a clean checkout using documented, repeatable commands.

## Requirements

### Requirement: Monorepo layout

The repository SHALL organize code as a monorepo with a `backend/` application (Python API) and a `frontend/` application (React SPA), each independently runnable from its own directory.

#### Scenario: Clean checkout exposes both apps

- **WHEN** a contributor clones the repository
- **THEN** `backend/` and `frontend/` exist at the root, each with its own dependency manifest and run instructions

### Requirement: Local PostgreSQL via Docker Compose

The repository SHALL provide a Docker Compose configuration that starts a local PostgreSQL database for development, reachable at the host and port the backend is configured to expect.

#### Scenario: Starting the database

- **WHEN** a contributor runs the Docker Compose start command from the repository root
- **THEN** a PostgreSQL container starts, is reachable by the backend, and keeps its data on a named volume across restarts

### Requirement: Environment-based backend configuration

The backend SHALL read its environment-specific settings — at minimum the database connection string — from environment variables, and the repository SHALL include a committed example file listing every required variable.

#### Scenario: Fresh setup from the example file

- **WHEN** a contributor copies the example environment file to `.env` and starts the backend
- **THEN** the backend connects to the local PostgreSQL database without any code changes

### Requirement: Schema managed by versioned migrations

All database schema changes SHALL be applied through versioned migrations runnable with a single documented command, never through manual DDL.

#### Scenario: Applying migrations to a fresh database

- **WHEN** a contributor runs the documented migration command against an empty local PostgreSQL database
- **THEN** all pending migrations apply in order and the command reports success

#### Scenario: Baseline contains no domain tables

- **WHEN** the migrations shipped by this change are applied
- **THEN** the database contains only migration bookkeeping and no application domain tables, since users, accounts, categories, transactions, and budgets arrive with later changes

### Requirement: Frontend dev server

The frontend SHALL be a runnable React + TypeScript application with Tailwind CSS configured, served by a local development server with hot module replacement.

#### Scenario: Starting the frontend

- **WHEN** a contributor runs the frontend dev command from `frontend/`
- **THEN** the application is served locally and renders a placeholder view without console errors

### Requirement: Documented cold start

The repository root SHALL document the commands to start the full local stack (database, backend, frontend) from a clean checkout.

#### Scenario: New contributor brings up the stack

- **WHEN** a contributor follows the root README on a clean checkout with Docker and the language runtimes installed
- **THEN** they can start PostgreSQL, a backend whose `GET /health` responds `200 OK`, and the frontend dev server
