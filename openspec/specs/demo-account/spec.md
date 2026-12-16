# Demo Account Specification

## Purpose

Gives visitors credential-free, one-click access to a shared demo account so they can explore SpendWise instantly, while guaranteeing that account stays read-only so every visitor sees the same intact data.

## Requirements

### Requirement: One-click demo access

The system SHALL expose a public demo endpoint that requires no credentials and returns a session token and profile for the shared demo account, creating the demo account on first use so a fresh deployment is explorable out of the box.

#### Scenario: Demo access on a fresh deployment

- **WHEN** a client calls the demo endpoint against a database that has no demo account
- **THEN** the system creates the demo account marked with a demo flag and responds with a session token and its profile

#### Scenario: Repeated demo access reuses the account

- **WHEN** the demo endpoint is called again after the demo account exists
- **THEN** the system issues a new token for the same shared demo account without duplicating it

#### Scenario: One-click entry from the UI

- **WHEN** a visitor clicks the demo access button on the login screen
- **THEN** the SPA obtains demo access without filling any form and enters the protected area in demo mode

#### Scenario: One-click entry from the landing page

- **WHEN** a visitor clicks `Probar Demo` on the landing page
- **THEN** the SPA obtains demo access without filling any form and enters the protected area in demo mode

### Requirement: Demo account is not password-reachable

The demo account SHALL NOT be usable through the regular login flow; it is reachable only through the demo endpoint.

#### Scenario: Demo credentials never authenticate

- **WHEN** a user attempts to log in with the demo account's email and any password
- **THEN** the system responds with the generic invalid-credentials error

### Requirement: Demo account is read-only

While authenticated as the demo account, the system SHALL reject every attempt to create, modify, or delete data outside the auth endpoints, responding `403 Forbidden` with error code `DEMO_READ_ONLY`, while reads remain available.

#### Scenario: Demo mutation is rejected

- **WHEN** a request authenticated with the demo account's token sends a `POST`, `PUT`, `PATCH`, or `DELETE` to any non-auth API resource
- **THEN** the system responds `403 Forbidden` with error code `DEMO_READ_ONLY` and performs no change

#### Scenario: Demo reads still work

- **WHEN** a request authenticated with the demo account's token performs a `GET`
- **THEN** the system serves the response normally

#### Scenario: Real users are unaffected

- **WHEN** a request authenticated with a non-demo user's token sends a mutation to the same resource
- **THEN** the request is processed without the read-only restriction

#### Scenario: Auth endpoints are exempt

- **WHEN** the demo account's token is used on an auth endpoint
- **THEN** the read-only guard does not block the request

### Requirement: Visible demo mode in the UI

The SPA SHALL make demo mode visible while a demo session is active, stating that data is read-only and offering a path to create a free account.

#### Scenario: Demo notice is shown

- **WHEN** a visitor explores the app through the demo account
- **THEN** the protected area displays a persistent notice that it is a read-only demo, with a link to the registration screen

#### Scenario: Real users see no demo notice

- **WHEN** a non-demo user is logged in
- **THEN** the protected area shows no demo notice

### Requirement: Demo account is pre-loaded with starter data

The system SHALL pre-load the demo account, on first demo access, with the default category set, at least three representative accounts — including "Efectivo", "Mercado Pago", and "Banco Galicia" — a realistic transaction history of at least four months across those accounts and categories, and current-month budgets covering the three alert states, so a visitor immediately sees populated screens with meaningful history, and repeated demo access SHALL never duplicate that data.

#### Scenario: Fresh demo access shows populated data

- **WHEN** a client calls the demo endpoint against a database that has no demo account
- **THEN** the created demo account owns the eleven default categories, at least three accounts with ARS balances, transactions spanning at least four months, and current-month budgets in the `ok`, `warning`, and `exceeded` states

#### Scenario: Demo budgets cover the three alert states

- **GIVEN** the demo account with its starter data
- **WHEN** the current month's budgets are listed
- **THEN** budgets appear in each of the three alert states, with each budget's spent amount matching the seeded movements of its category in the current month

#### Scenario: Demo balances derive from movements

- **GIVEN** the demo account with its starter data
- **WHEN** any of the demo accounts is read
- **THEN** its current balance equals its `initial_balance` plus its income transactions minus its expense transactions

#### Scenario: Repeated demo access does not duplicate data

- **GIVEN** the demo account with its starter data already exists
- **WHEN** the demo endpoint is called again
- **THEN** the same accounts, categories, transactions, and budgets are returned without creating duplicates

### Requirement: Demo mode is explorable but read-only in the UI

While a demo session is active, the SPA SHALL keep every management screen's create, edit, and delete controls visible and operable up to opening their forms, SHALL present inside each such modal a notice that saving requires a free account with a path to registration, and SHALL disable the modal's confirming action — the backend's read-only rejection remains the safety net.

#### Scenario: Controls stay visible in demo mode

- **GIVEN** a demo session
- **WHEN** any of the accounts, categories, transactions, or budgets screens is viewed
- **THEN** its create control and every row's edit and delete controls are visible and open their modals

#### Scenario: Forms are explorable with the demo notice

- **GIVEN** a demo session
- **WHEN** a visitor opens a create or edit modal
- **THEN** its fields and selectors respond normally, and a notice inside the modal explains that saving requires a free account, linking to the registration screen

#### Scenario: Confirming actions are disabled in demo mode

- **GIVEN** a demo session
- **WHEN** a create, edit, delete, or archive confirmation modal is open
- **THEN** its save or confirm button is disabled, so no mutation request is sent from that path

#### Scenario: Real users are unaffected

- **GIVEN** a non-demo session
- **WHEN** the same modals are used
- **THEN** no demo notice appears and the confirming actions are enabled
