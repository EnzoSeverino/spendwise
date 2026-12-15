# Health Check Specification

## Purpose

Provides an unauthenticated HTTP health endpoint that humans, CI, and deploy platforms can poll to confirm the SpendWise backend is running and connected to its database.

## Requirements

### Requirement: Unauthenticated health status

The system SHALL expose a `GET /health` endpoint that reports overall service status without requiring any credentials.

#### Scenario: Service is running

- **WHEN** a client sends `GET /health` to the backend with no authentication
- **THEN** the system responds `200 OK` with a JSON body reporting `status: "ok"`

### Requirement: Health remains public after route protection

The `GET /health` endpoint SHALL stay publicly accessible even after authentication and route protection are introduced in later changes, so infrastructure probes are never locked out.

#### Scenario: Auth middleware does not gate health checks

- **WHEN** route protection is active and an anonymous client sends `GET /health`
- **THEN** the system returns the health response instead of `401` or `403`

### Requirement: Health includes database connectivity

The health response SHALL report whether the backend can connect to its configured PostgreSQL database, distinguishing a healthy service from a degraded one.

#### Scenario: Database reachable

- **GIVEN** the configured PostgreSQL database is reachable
- **WHEN** a client sends `GET /health`
- **THEN** the system responds `200 OK` with `status: "ok"` and `database: "ok"`

#### Scenario: Database unreachable

- **GIVEN** the configured PostgreSQL database is unreachable
- **WHEN** a client sends `GET /health`
- **THEN** the system responds `503 Service Unavailable` with `status: "error"` and `database: "error"`, and the backend process keeps running without crashing
