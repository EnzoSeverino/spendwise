# Transactions Specification

## Purpose

Per-user income and expense movements in ARS — the ledger at the heart of SpendWise: validated references to the owner's accounts and categories, a filtered and paginated history, account balances that always derive from movements, and the screen where movements are recorded, consulted, corrected, and deleted.

## Requirements

### Requirement: Transactions are private to their owner

The system SHALL expose every transaction only to the user who owns it, deriving ownership exclusively from the authenticated session, and SHALL answer any request for a transaction that is unknown or belongs to another user with `404 Not Found` without revealing whether the transaction exists elsewhere.

#### Scenario: Listing returns only own transactions

- **GIVEN** users A and B each own transactions
- **WHEN** user A lists their transactions
- **THEN** the response contains only transactions owned by user A

#### Scenario: Foreign transaction id is rejected

- **GIVEN** a transaction owned by user B
- **WHEN** user A requests, updates, or deletes it by id
- **THEN** the system responds `404 Not Found` and the transaction is unchanged

### Requirement: Transaction creation with validated references

The system SHALL let an authenticated user create a transaction with a `type` of exactly `income` or `expense`, a strictly positive `amount` in ARS, a `transaction_date`, an active owned `account_id`, an active owned `category_id` whose type matches the transaction's, and an optional `description` of at most 140 characters, rejecting violations with `422 Unprocessable Entity` and unknown or foreign references with `404 Not Found`.

#### Scenario: Successful creation

- **WHEN** a user creates a transaction with a valid `type`, a strictly positive `amount`, a `transaction_date`, an active owned account, and an active owned category whose type matches
- **THEN** the system responds `201 Created` with the transaction's data, owned by that user

#### Scenario: Category type mismatch is rejected

- **GIVEN** an active expense category owned by the user
- **WHEN** the user creates an `income` transaction referencing it
- **THEN** the system responds `422 Unprocessable Entity` and no transaction is created

#### Scenario: Inactive account or category is rejected

- **GIVEN** an account or a category of the user marked inactive
- **WHEN** the user creates a transaction referencing it
- **THEN** the system responds `422 Unprocessable Entity` and no transaction is created

#### Scenario: Unknown or foreign reference is rejected

- **GIVEN** an `account_id` or `category_id` that does not exist or belongs to another user
- **WHEN** the user creates a transaction referencing it
- **THEN** the system responds `404 Not Found` and no transaction is created

#### Scenario: Non-positive amount is rejected

- **WHEN** a user creates a transaction with an `amount` of zero or less
- **THEN** the system responds `422 Unprocessable Entity` and no transaction is created

#### Scenario: Over-long description is rejected

- **WHEN** a user creates a transaction with a `description` of 141 characters
- **THEN** the system responds `422 Unprocessable Entity` and no transaction is created

### Requirement: Transaction editing

The system SHALL let a transaction's owner update its `type`, `amount`, `transaction_date`, `account_id`, `category_id`, and `description`, applying the same validation as creation on every update and leaving the transaction unchanged when any rule fails.

#### Scenario: Successful update

- **WHEN** the owner updates a transaction's amount, date, description, account, or category with valid values
- **THEN** the change is persisted and returned

#### Scenario: An update to a mismatched category is rejected

- **GIVEN** an expense transaction
- **WHEN** the owner updates it to reference an active income category
- **THEN** the system responds `422 Unprocessable Entity` and the transaction keeps its previous category

### Requirement: Transaction deletion

The system SHALL let a transaction's owner delete it physically, responding `204 No Content`, and the deleted movement SHALL immediately disappear from the owner's transaction history.

#### Scenario: Deleted transaction disappears

- **WHEN** the owner deletes a transaction
- **THEN** the system responds `204 No Content` and a subsequent listing no longer contains it

### Requirement: Filtered and paginated transaction history

The system SHALL return the owner's transactions ordered by `transaction_date` descending and then by creation time descending, in pages of a bounded size accompanied by the total count, and SHALL support combining a calendar-month or inclusive date-range filter, a `type` filter of `income` or `expense`, a category filter, an account filter, and a case-insensitive search over `description`, returning only transactions that satisfy every active filter.

#### Scenario: Newest movements come first

- **GIVEN** transactions on different dates, two of them on the same date
- **WHEN** the user lists their transactions
- **THEN** they are ordered by `transaction_date` descending and the same-date pair by most recent creation first

#### Scenario: Type filter

- **GIVEN** income and expense transactions
- **WHEN** the user lists with the `expense` type filter
- **THEN** only expense transactions are returned

#### Scenario: Month filter

- **GIVEN** transactions in November and December 2026
- **WHEN** the user lists with the `2026-12` month filter
- **THEN** only December's transactions are returned

#### Scenario: Date range filter

- **GIVEN** transactions before, inside, and after a range
- **WHEN** the user lists with an inclusive `date_from` and `date_to`
- **THEN** only the transactions inside the range are returned

#### Scenario: Combined filters

- **GIVEN** transactions across two accounts and several categories
- **WHEN** the user lists with one account, one category, and a type filter together
- **THEN** only transactions satisfying all three are returned

#### Scenario: Description search is case-insensitive

- **GIVEN** transactions described "Café de especialidad" and "Supermercado"
- **WHEN** the user lists searching for "CAFÉ"
- **THEN** only the "Café de especialidad" transaction is returned

#### Scenario: Pagination returns the requested window

- **GIVEN** 25 transactions and a page size of 20
- **WHEN** the user requests the second page
- **THEN** the response contains the last 5 transactions and reports the total as 25

### Requirement: Transactions keep account balances current

The system SHALL keep every account's current balance in sync with its transaction history, derived dynamically as `initial_balance` plus the account's income movements minus its expense movements — never from a stored running total — adjusting automatically whenever a movement is created, updated, or deleted.

#### Scenario: Income raises the balance

- **GIVEN** an account with an initial balance of zero
- **WHEN** the owner creates a `$ 1.000` income on it
- **THEN** the account's current balance is `$ 1.000`

#### Scenario: Expense lowers the balance

- **GIVEN** an account with a current balance of `$ 1.000`
- **WHEN** the owner creates a `$ 250` expense on it
- **THEN** the account's current balance is `$ 750`

#### Scenario: Editing an amount recalculates

- **GIVEN** an account whose balance counts a `$ 100` expense
- **WHEN** the owner edits that expense to `$ 300`
- **THEN** the account's current balance reflects the `$ 300` expense

#### Scenario: Moving a transaction moves its effect

- **GIVEN** an expense on account A
- **WHEN** the owner edits it to be on account B
- **THEN** account A's current balance no longer reflects the expense and account B's does

#### Scenario: Deleting recalculates

- **GIVEN** an account whose balance counts a movement
- **WHEN** the owner deletes that movement
- **THEN** the account's current balance is as if the movement never existed

### Requirement: Transactions screen

The SPA SHALL provide a transactions screen headed by a summary of the user's active accounts with their current balances, listing movements with each one's category identity, description, account of origin, date, and signed amount in ARS, narrowed by a combined filter bar of description search plus `type`, category, account, and month selectors, with a pagination footer, rendering the full table on medium-and-wider screens and stacked rows on small ones.

#### Scenario: Account summary heads the screen

- **WHEN** a user opens the transactions screen
- **THEN** each active account renders above the history with its entity icon, name, and current balance formatted in ARS

#### Scenario: Rows render identity and amounts

- **WHEN** the history contains movements
- **THEN** each row shows the category's icon and color, the description, the account's icon and name, the date, and the signed amount in ARS — `+` in green for income and `-` in neutral for expenses

#### Scenario: Filters narrow the history

- **WHEN** the user selects a category and types a description fragment
- **THEN** only the matching movements are listed

#### Scenario: Pagination navigates the history

- **GIVEN** more movements than one page
- **WHEN** the user moves to the next page
- **THEN** the next window of movements is listed and the footer states the visible range and total

#### Scenario: Small screens stack the rows

- **WHEN** the viewport is below 768px
- **THEN** movements render as stacked rows with the same data and the filter selects compact into a grid

### Requirement: Recording and amending movements from the screen

The SPA SHALL let the user register a movement through a `Nuevo movimiento` modal — choosing a `type`, a strictly positive amount in ARS, an active category whose type matches the chosen `type`, an active account, a date defaulting to today, and an optional description of at most 140 characters — and edit or delete a movement from its row, surfacing the backend's validation errors on the form without navigating away and refreshing the history and account balances after every save.

#### Scenario: Creating a movement from the screen

- **WHEN** the user submits a valid `Nuevo movimiento` form
- **THEN** the movement appears in the history and the account balances update

#### Scenario: The category selector follows the chosen type

- **WHEN** the user switches the form's type to Ingreso
- **THEN** only income categories are offered

#### Scenario: Backend errors are surfaced on the form

- **WHEN** the backend rejects a submission, such as a type-mismatched category
- **THEN** the SPA shows the backend's error message on the form without navigating away

#### Scenario: Editing a movement from the row

- **WHEN** the user edits a movement's amount and saves
- **THEN** the row and the account balances reflect the change

#### Scenario: Deleting a movement from the row

- **WHEN** the user deletes a movement and confirms
- **THEN** it disappears from the history and the account balances recalculate

### Requirement: Transaction history empty states

The transactions history SHALL distinguish its two zero-result presentations: for a user with no movements at all it SHALL show a friendly empty state with a direct call to action to register the first movement, and for a view whose active filters match nothing it SHALL instead state that no movements match the filters.

#### Scenario: A user without movements sees the invitation

- **GIVEN** a registered user with no movements
- **WHEN** the history is presented
- **THEN** it shows a friendly empty state with a direct call to action to register the first movement

#### Scenario: A filter match miss is not mistaken for no history

- **GIVEN** a user with movements, and filters that match none of them
- **WHEN** the history is presented
- **THEN** it states that no movements match the filters, instead of presenting the no-history invitation
