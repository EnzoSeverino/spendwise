# Accounts Specification

## Purpose

Per-user financial accounts and wallets — where money lives and where each movement comes from or goes — including their identity (type and entity icon), computed balances, safe lifecycle, and the screen that manages them.

## Requirements

### Requirement: Accounts are private to their owner

The system SHALL expose every account only to the user who owns it, deriving ownership exclusively from the authenticated session, and SHALL answer any request for an account that is unknown or belongs to another user with `404 Not Found` without revealing whether the account exists elsewhere.

#### Scenario: Listing returns only own accounts

- **GIVEN** users A and B each own accounts
- **WHEN** user A lists their accounts
- **THEN** the response contains only accounts owned by user A

#### Scenario: Foreign account id is rejected

- **GIVEN** an account owned by user B
- **WHEN** user A requests, updates, or deletes it by id
- **THEN** the system responds `404 Not Found` and the account is unchanged

### Requirement: Account creation with validated identity

The system SHALL let an authenticated user create an account by providing a name, a type among `cash`, `bank`, `wallet`, `card`, an `icon_key` from the allowed catalog, and a non-negative `initial_balance` in ARS, rejecting unknown types or icon keys with `422 Unprocessable Entity`.

#### Scenario: Successful creation

- **WHEN** a user creates an account with a valid name, type, `icon_key`, and non-negative `initial_balance`
- **THEN** the system responds `201 Created` with the account's data, owned by that user

#### Scenario: Invalid type or icon key is rejected

- **WHEN** a user creates an account with a type outside the allowed set or an `icon_key` outside the allowed catalog
- **THEN** the system responds `422 Unprocessable Entity` and no account is created

### Requirement: Active account names are unique per user

The system SHALL NOT allow a user to keep two active accounts with the same name, comparing case-insensitively, and SHALL reject a duplicate with `409 Conflict`.

#### Scenario: Duplicate active name is rejected

- **GIVEN** a user has an active account named "Efectivo"
- **WHEN** the user creates another account named "efectivo"
- **THEN** the system responds `409 Conflict` and no new account is created

#### Scenario: An archived account frees its name

- **GIVEN** a user has an archived account named "Vieja"
- **WHEN** the user creates a new account named "vieja"
- **THEN** the system responds `201 Created`

### Requirement: Current balance is computed from movements

The system SHALL compute each account's current balance dynamically as `initial_balance` plus the sum of income movements minus the sum of expense movements on that account, never storing a manually editable running total, and SHALL expose both the initial and the current balance.

#### Scenario: Balance equals the initial balance without movements

- **WHEN** an account has no movements
- **THEN** its current balance equals its `initial_balance`

#### Scenario: Editing the initial balance recalculates

- **WHEN** a user edits an account's `initial_balance`
- **THEN** the account's current balance reflects the new base value

### Requirement: Safe account deletion

The system SHALL delete an account that has no transaction history physically, and SHALL archive an account that has history by marking it inactive — preserving past records and calculations — and the default account listing SHALL exclude archived accounts.

#### Scenario: Unused account is deleted physically

- **GIVEN** an account with no transactions
- **WHEN** its owner deletes it
- **THEN** the account is permanently removed and no longer appears in the listing

#### Scenario: Account with history is archived instead

- **GIVEN** an account with associated transactions
- **WHEN** its owner deletes it
- **THEN** the account is marked inactive, its historical data stays intact, and it disappears from the default listing

#### Scenario: Archived accounts are excluded from the listing

- **GIVEN** a user has active and archived accounts
- **WHEN** the user lists their accounts
- **THEN** the response contains only the active accounts

### Requirement: Account editing

The system SHALL let an account's owner update its name, type, `icon_key`, and `initial_balance`, applying the same validation as creation, and SHALL reject a rename that collides with another active account name with `409 Conflict`.

#### Scenario: Successful update

- **WHEN** the owner updates an account's name, icon, or initial balance with valid values
- **THEN** the change is persisted and returned, and the current balance reflects any new initial balance

#### Scenario: Renaming to a taken name is rejected

- **GIVEN** the owner has another active account named "Galicia"
- **WHEN** the owner renames a different account to "galicia"
- **THEN** the system responds `409 Conflict` and neither account changes

### Requirement: Every user starts with an initial account

The system SHALL create for every new user, upon successful registration, an active initial account named "Efectivo" of type `cash` with a zero initial balance in ARS, owned by that user and immediately usable.

#### Scenario: Registration provisions the initial account

- **WHEN** a visitor completes registration successfully
- **THEN** the new user owns an active account named "Efectivo" of type `cash` with a zero initial balance

### Requirement: Account management screen

The SPA SHALL provide an accounts screen that lists the user's active accounts showing each account's entity icon, name, type, and current balance in ARS, and offers creation, editing, and deletion, surfacing the backend's validation and safe-deletion outcomes without navigating away.

#### Scenario: Listing shows identity and balances

- **WHEN** a user opens the accounts screen
- **THEN** each active account renders with its entity icon, name, type, and current balance formatted in ARS

#### Scenario: Creating an account from the screen

- **WHEN** the user submits the account form with a name, type, icon, and initial balance
- **THEN** the new account appears in the list with its icon and computed balance

#### Scenario: Backend errors are surfaced on the form

- **WHEN** the backend rejects an account submission, such as a duplicate name
- **THEN** the SPA shows the backend's error message on the form without navigating away

#### Scenario: Deleting an unused account from the screen

- **WHEN** the user deletes an account that has no movements and confirms
- **THEN** the account disappears from the list
