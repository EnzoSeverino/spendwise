# App Navigation Specification

## Purpose

The authenticated app's persistent navigation — how a logged-in user moves between the five app sections on desktop and small screens, always knowing where they are.

## Requirements

### Requirement: Persistent navigation among app sections

The SPA SHALL provide, on every authenticated screen, persistent navigation to the five app sections — Dashboard, Transacciones, Cuentas, Presupuestos, Categorías — and SHALL highlight the section currently being viewed.

#### Scenario: All sections are reachable

- **WHEN** a logged-in user views the navigation
- **THEN** the five sections are listed and each one navigates to its screen

#### Scenario: The active section is highlighted

- **WHEN** the user is viewing the Cuentas screen
- **THEN** the navigation marks Cuentas as the active section, distinct from the rest

#### Scenario: Internal sections require a session

- **WHEN** an anonymous visitor opens a navigation destination such as `/accounts` or `/categories`
- **THEN** the SPA redirects them to the login screen

### Requirement: Navigation adapts to small screens

The SPA SHALL keep the navigation sidebar visible on desktop widths, and on narrower screens SHALL collapse it into a top bar whose menu toggle opens the same sections as an overlay drawer that closes without leaving the current screen.

#### Scenario: Desktop shows the sidebar

- **WHEN** the viewport is at desktop width
- **THEN** the navigation sidebar is visible alongside the content

#### Scenario: Narrow screens get a top bar and drawer

- **WHEN** the viewport is below desktop width
- **THEN** the sidebar is hidden and a top bar with a menu toggle is shown instead

#### Scenario: The drawer opens and closes in place

- **GIVEN** a narrow viewport with the drawer closed
- **WHEN** the user toggles the menu
- **THEN** the navigation opens as an overlay drawer, and closing it returns to the current screen unchanged
