# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
