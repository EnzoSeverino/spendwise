# Budgets Specification

## Purpose

Monthly ARS spending limits per expense category — owned by each user, validated against the business rules, with live progress computation, 80%/100% alert states, and the screen that manages them.

## Requirements

### Requirement: Budgets are private to their owner

The system SHALL expose every budget only to the user who owns it, deriving ownership exclusively from the authenticated session, and SHALL answer any request for a budget that is unknown or belongs to another user with `404 Not Found` without revealing whether the budget exists elsewhere.

#### Scenario: Listing returns only own budgets

- **GIVEN** users A and B each own budgets
- **WHEN** user A lists their budgets
- **THEN** the response contains only budgets owned by user A

#### Scenario: Foreign budget id is rejected

- **GIVEN** a budget owned by user B
- **WHEN** user A requests, updates, or deletes it by id
- **THEN** the system responds `404 Not Found` and the budget is unchanged

#### Scenario: Unauthenticated requests are rejected

- **WHEN** a budget is requested without a valid session token
- **THEN** the system responds `401 Unauthorized` and no budget data is returned

### Requirement: Budget creation for an active expense category

The system SHALL let an authenticated user create a budget by choosing an active owned category of type `expense`, a calendar month in `YYYY-MM` format, and a strictly positive limit in ARS, rejecting an income-type category, an inactive category, or a non-positive limit with `422 Unprocessable Entity`, an unknown or foreign category with `404 Not Found`, and a second budget for the same category in the same month with `409 Conflict`.

#### Scenario: Successful creation

- **WHEN** a user creates a budget with an active expense category, a valid month, and a positive limit
- **THEN** the system responds `201 Created` with the budget's data and progress, owned by that user

#### Scenario: Income category is rejected

- **GIVEN** an active income category owned by the user
- **WHEN** the user creates a budget referencing it
- **THEN** the system responds `422 Unprocessable Entity` and no budget is created

#### Scenario: Inactive category is rejected

- **GIVEN** an expense category of the user marked inactive
- **WHEN** the user creates a budget referencing it
- **THEN** the system responds `422 Unprocessable Entity` and no budget is created

#### Scenario: Unknown or foreign category is rejected

- **GIVEN** a `category_id` that does not exist or belongs to another user
- **WHEN** the user creates a budget referencing it
- **THEN** the system responds `404 Not Found` and no budget is created

#### Scenario: Non-positive limit is rejected

- **WHEN** a user creates a budget with a limit of zero or less
- **THEN** the system responds `422 Unprocessable Entity` and no budget is created

#### Scenario: Duplicate budget for the same category and month is rejected

- **GIVEN** the user already has a budget for the Alimentación category in `2026-12`
- **WHEN** the user creates another budget for that category in `2026-12`
- **THEN** the system responds `409 Conflict` and no second budget is created

#### Scenario: The same category may be budgeted in another month

- **GIVEN** the user already has a budget for the Alimentación category in `2026-12`
- **WHEN** the user creates another budget for that category in `2027-01`
- **THEN** the system responds `201 Created`

### Requirement: Budget editing keeps its identity

The system SHALL let a budget's owner update its limit amount, applying the same positivity validation as creation, and SHALL NOT allow changing a budget's category or month after creation, rejecting an update that changes either with `422 Unprocessable Entity`.

#### Scenario: Successful limit update

- **WHEN** the owner updates a budget's limit with a positive amount
- **THEN** the change is persisted and returned with the recomputed progress

#### Scenario: Non-positive limit is rejected

- **WHEN** the owner updates a budget with a limit of zero or less
- **THEN** the system responds `422 Unprocessable Entity` and the budget keeps its previous limit

#### Scenario: Identity change is rejected

- **GIVEN** a budget for the Alimentación category in `2026-12`
- **WHEN** the owner submits an update that changes its category or its month
- **THEN** the system responds `422 Unprocessable Entity` and the budget is unchanged

### Requirement: Budget deletion

The system SHALL let a budget's owner delete it physically, responding `204 No Content`, and the deleted budget SHALL immediately disappear from the owner's budget listing.

#### Scenario: Deleted budget disappears

- **WHEN** the owner deletes a budget
- **THEN** the system responds `204 No Content` and a subsequent listing no longer contains it

### Requirement: Budget progress and alert states

The system SHALL compute a budget's spent amount as the sum of the category's `expense` movements within the budget's calendar month regardless of account, its percentage as the spent amount divided by the limit times 100 rounded to one decimal, and its alert state from that rounded percentage: `ok` below 80, `warning` from 80 up to but not including 100, and `exceeded` from 100 onwards.

#### Scenario: Spending across accounts sums into one budget

- **GIVEN** a budget for the Transporte category and the month's expense movements on that category split across Efectivo and Mercado Pago
- **WHEN** the budget's progress is computed
- **THEN** the spent amount equals the sum of both accounts' movements on that category

#### Scenario: Consumption below the threshold stays ok

- **GIVEN** a budget with a `$ 200.000` limit and `$ 150.000` spent in the month
- **WHEN** the budget's progress is computed
- **THEN** the percentage is `75.0` and the state is `ok`

#### Scenario: Reaching 80 percent is warning

- **GIVEN** a budget whose month spending equals exactly 80 percent of its limit
- **WHEN** the budget's progress is computed
- **THEN** the state is `warning`

#### Scenario: Reaching 100 percent is exceeded

- **GIVEN** a budget whose month spending equals exactly 100 percent of its limit
- **WHEN** the budget's progress is computed
- **THEN** the state is `exceeded`

#### Scenario: A rounding boundary promotes to warning

- **GIVEN** a budget whose month spending is 79.96 percent of its limit
- **WHEN** the budget's progress is computed
- **THEN** the percentage is rounded to `80.0` and the state is `warning`

#### Scenario: No spending stays ok

- **GIVEN** a budget whose category has no expense movements in the month
- **WHEN** the budget's progress is computed
- **THEN** the spent amount is `0`, the percentage is `0.0`, and the state is `ok`

### Requirement: Budget listing for a month with progress

The system SHALL return, for a requested calendar month in `YYYY-MM` format, the user's budgets of that month each carrying the category's identity, color, and icon, the limit, the spent amount, the percentage, and the alert state, ordered by consumed percentage descending, and SHALL reject a malformed month with `422 Unprocessable Entity`.

#### Scenario: Budgets carry identity and progress

- **GIVEN** a user with a budget for the month
- **WHEN** the user lists their budgets for that month
- **THEN** each entry shows its category's identity, the limit and spent amounts in ARS, the percentage, and the alert state

#### Scenario: Most consumed budgets come first

- **GIVEN** budgets at 40, 95, and 120 percent of their limits in the month
- **WHEN** the user lists their budgets for that month
- **THEN** the entries are ordered 120, 95, 40

#### Scenario: A month without budgets returns an empty list

- **GIVEN** a user with budgets in December 2026 only
- **WHEN** the user lists their budgets for `2026-11`
- **THEN** the response is an empty list

#### Scenario: A budget of an archived category stays listed

- **GIVEN** a budget whose category was archived by the safe category deletion
- **WHEN** the user lists their budgets for that month
- **THEN** the budget still appears with its category's identity and its computed progress

#### Scenario: Malformed month is rejected

- **WHEN** the user lists their budgets with month `2026-13`
- **THEN** the system responds `422 Unprocessable Entity` and no budget list is returned

### Requirement: Budget management screen

The SPA SHALL provide a budgets screen that, for a month chosen with a selector defaulting to the current calendar month, lists the user's budgets as semantic progress rows and offers creating, editing, and deleting them, surfacing the backend's errors without navigating away.

#### Scenario: The screen opens on the current month

- **WHEN** a user opens the budgets screen
- **THEN** the selector presents the current calendar month and the list shows that month's budgets

#### Scenario: Rows render identity, amounts, and semantic states

- **GIVEN** budgets of the selected month in the three alert states
- **WHEN** the screen presents the list
- **THEN** each row shows its category icon and name, its `$ gastado / $ límite` amounts and percentage formatted in ARS, a progress bar that is indigo below 80 percent, amber from 80 to 99, and red from 100 onwards, and an alert pill only on the amber and red rows

#### Scenario: Creating a budget from the modal

- **WHEN** the user submits the budget form with an active expense category, the selected month, and a positive amount
- **THEN** the new budget appears in the list with its progress

#### Scenario: The category selector offers only active expense categories

- **GIVEN** the user has active expense, active income, and archived expense categories
- **WHEN** the user opens the budget form
- **THEN** only the active expense categories are offered

#### Scenario: A duplicate is surfaced on the form

- **WHEN** the user submits a budget for a category and month that already has one
- **THEN** the SPA shows the backend's conflict message on the form without navigating away

#### Scenario: Editing the limit from the row

- **WHEN** the user edits a budget's limit from its row and saves a positive amount
- **THEN** the row reflects the new limit and recomputed progress

#### Scenario: Deleting with confirmation

- **WHEN** the user deletes a budget and confirms
- **THEN** the row disappears from the list

#### Scenario: A month without budgets shows the empty state

- **GIVEN** the selected month has no budgets
- **WHEN** the screen presents the list
- **THEN** it shows a friendly empty state inviting the user to create their first budget for that month

### Requirement: Budget progress stays current after movement changes

The SPA SHALL keep presented budget progress current: whenever an expense movement is created, edited, or deleted, the budgets presented on the budgets screen SHALL reflect the change without a manual reload.

#### Scenario: Saving an expense refreshes the progress

- **GIVEN** the budgets screen showing a category with an active budget
- **WHEN** the user saves a new expense on that category from the transactions screen and returns
- **THEN** the budget row's spent amount, percentage, and state reflect the new movement

#### Scenario: Deleting a movement recalculates

- **GIVEN** a budget whose spent amount counts a movement
- **WHEN** the user deletes that movement
- **THEN** the budget's progress no longer counts it

#### Scenario: Editing a movement moves its effect

- **GIVEN** a budget whose spent amount counts a movement on its category
- **WHEN** the user edits that movement to another category
- **THEN** the first category's budget progress drops the movement and the other category's budget gains it
