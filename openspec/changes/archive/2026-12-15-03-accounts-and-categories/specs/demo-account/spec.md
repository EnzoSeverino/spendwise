# Spec Delta

## ADDED Requirements

### Requirement: Demo account is pre-loaded with starter data

The system SHALL pre-load the demo account, on first demo access, with the default category set and at least three representative accounts with realistic ARS balances — including "Efectivo", "Mercado Pago", and "Banco Galicia" — so a visitor immediately sees populated screens, and repeated demo access SHALL never duplicate that data.

#### Scenario: Fresh demo access shows populated data

- **WHEN** a client calls the demo endpoint against a database that has no demo account
- **THEN** the created demo account owns the eleven default categories and at least three accounts with ARS balances

#### Scenario: Repeated demo access does not duplicate data

- **GIVEN** the demo account with its starter data already exists
- **WHEN** the demo endpoint is called again
- **THEN** the same accounts and categories are returned without creating duplicates
