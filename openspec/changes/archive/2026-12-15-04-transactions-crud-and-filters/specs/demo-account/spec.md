# Spec Delta

## MODIFIED Requirements

### Requirement: Demo account is pre-loaded with starter data

The system SHALL pre-load the demo account, on first demo access, with the default category set, at least three representative accounts — including "Efectivo", "Mercado Pago", and "Banco Galicia" — and a realistic transaction history of at least four months across those accounts and categories, so a visitor immediately sees populated screens with meaningful history, and repeated demo access SHALL never duplicate that data.

#### Scenario: Fresh demo access shows populated data

- **WHEN** a client calls the demo endpoint against a database that has no demo account
- **THEN** the created demo account owns the eleven default categories, at least three accounts with ARS balances, and transactions spanning at least four months

#### Scenario: Demo balances derive from movements

- **GIVEN** the demo account with its starter data
- **WHEN** any of the demo accounts is read
- **THEN** its current balance equals its `initial_balance` plus its income transactions minus its expense transactions

#### Scenario: Repeated demo access does not duplicate data

- **GIVEN** the demo account with its starter data already exists
- **WHEN** the demo endpoint is called again
- **THEN** the same accounts, categories, and transactions are returned without creating duplicates
