# Landing Page Specification

## Purpose

The public marketing home of SpendWise: what an anonymous visitor sees before any login wall — the honest product presentation defined by the design system, its register and demo entry points, and the routing contract of the public root.

## Requirements

### Requirement: Public home routing

The SPA SHALL serve the landing page as the public home at `/` for visitors without a session, SHALL redirect an authenticated user visiting `/` to the dashboard, SHALL fall back to the landing for paths matching no route, and SHALL keep a visible path back to the landing from the login and registration screens.

#### Scenario: An anonymous visit sees the landing

- **WHEN** a visitor without a session opens `/`
- **THEN** the landing renders without requiring any login

#### Scenario: An authenticated visit goes to the app

- **GIVEN** a user with a valid session
- **WHEN** the user opens `/`
- **THEN** the SPA redirects to the dashboard

#### Scenario: Unknown paths fall back to the landing

- **WHEN** an anonymous visitor opens a path that matches no route, such as `/no-such-page`
- **THEN** the landing renders instead of a redirect to the login screen

#### Scenario: Auth screens link back to the landing

- **WHEN** a visitor is on the login or registration screen
- **THEN** the screen offers a link that returns to the landing

### Requirement: Landing presents the product

The SPA SHALL present the landing with the design system's section sequence — sticky dark navbar with anchor links, dark hero with two primary CTAs and three micro-badges, floating light preview with its mini KPIs, evolution chart, category donut, and alert card, four value pillars, the default-category grid, the statistics section, the dark final CTA banner, and the footer — with every visible amount in ARS `es-AR` with tabular numerals.

#### Scenario: All sections render in order

- **WHEN** an anonymous visitor opens the landing
- **THEN** navbar, hero, floating preview, value pillars, category grid, statistics section, final CTA banner, and footer are all present in that order

#### Scenario: Register CTAs lead to registration

- **WHEN** the visitor activates a register CTA such as `Empezar gratis` or `Crear cuenta gratis`
- **THEN** the SPA navigates to the registration screen

#### Scenario: Demo CTAs trigger the demo entry

- **WHEN** the visitor activates `Probar Demo`
- **THEN** the SPA starts the one-click demo entry without leaving the landing first

#### Scenario: Anchor links scroll within the page

- **WHEN** the visitor activates a navbar anchor such as `Funcionalidades`
- **THEN** the page scrolls to that section without navigating away

#### Scenario: Amounts render in ARS

- **WHEN** the preview and statistics sections render their figures
- **THEN** every amount uses `es-AR` thousands separators and tabular numerals

### Requirement: Honest landing content

The landing SHALL present only true, verifiable claims: it SHALL NOT show pricing tables, paid plans, invented usage metrics, or fabricated client logos, and the preview's figures SHALL be realistic mock ARS amounts rather than any live user's data.

#### Scenario: No fabricated commercial claims

- **WHEN** the landing renders
- **THEN** it shows no pricing table, no paid-plan comparison, no invented user counts, and no fabricated client logos

#### Scenario: Micro-badges state true properties

- **WHEN** the hero renders its micro-badges
- **THEN** each badge states a true property of the product, such as being free, requiring no card, and tracking in ARS

### Requirement: Landing responsive behavior

The landing SHALL remain fully usable from desktop down to small phones: the navbar's anchor links collapse on small screens while the logo and session actions remain, the floating preview's overlap and its alert card adapt so no figure is covered, and headings follow the design system's mobile scale without horizontal scrolling.

#### Scenario: Desktop shows the full navbar

- **WHEN** the viewport is at desktop width
- **THEN** the navbar shows the anchor links alongside the login and register actions

#### Scenario: Small screens trim the navbar

- **WHEN** the viewport is below the tablet breakpoint
- **THEN** the central anchor links are hidden and the logo plus session actions remain reachable

#### Scenario: The alert card never covers the figures

- **WHEN** the viewport is below the medium breakpoint
- **THEN** the floating alert card renders in the normal flow below the preview's charts instead of overlapping them

#### Scenario: No horizontal scrolling on phones

- **WHEN** the landing renders on a phone-width viewport
- **THEN** every section fits the width without horizontal scrolling
