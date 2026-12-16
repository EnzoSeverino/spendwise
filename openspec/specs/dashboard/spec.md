# Dashboard Specification

## Purpose

The monthly financial overview for the authenticated user: a KPI summary with month-over-month variation, a continuous income/expense evolution series, the expense distribution by category, the month's latest movements, and the screen that presents all of them for a user-selected month.

## Requirements

### Requirement: Dashboard aggregates are private to their owner

The system SHALL derive every dashboard aggregate exclusively from the authenticated session's own accounts and transactions, and SHALL reject any dashboard request made without an authenticated session with `401 Unauthorized`.

#### Scenario: Aggregates reflect only the owner's movements

- **GIVEN** users A and B each with movements in the same month
- **WHEN** each user requests their dashboard aggregates for that month
- **THEN** every total reflects only that user's own movements and accounts

#### Scenario: Unauthenticated requests are rejected

- **WHEN** a dashboard aggregate is requested without a valid session token
- **THEN** the system responds `401 Unauthorized` and no aggregate is returned

### Requirement: Monthly KPI summary for a selected month

For a requested calendar month in `YYYY-MM` format, the system SHALL return the four monthly KPIs in ARS — Balance Total as the sum of the current balances of all the user's accounts accompanied by the count of active accounts, Ingresos del mes as the sum of the month's income movements, Gastos del mes as the sum of the month's expense movements, and Ahorro del mes as income minus expense — and SHALL reject a malformed month with `422 Unprocessable Entity`.

#### Scenario: Sums reflect the selected month

- **GIVEN** income movements totalling `$ 1.100.000` and expense movements totalling `$ 614.500` in December 2026
- **WHEN** the user requests the summary for `2026-12`
- **THEN** the month's income is `1100000`, expenses are `614500`, and savings are `485500`

#### Scenario: Savings can be negative

- **GIVEN** a month whose expenses exceed its income
- **WHEN** the user requests that month's summary
- **THEN** Ahorro del mes is negative

#### Scenario: Balance Total sums every account's current balance

- **GIVEN** accounts with initial balances and movements, one account without movements, and one archived account that retains history
- **WHEN** the user requests the summary
- **THEN** Balance Total equals the sum of every account's current balance and is accompanied by the count of the user's active accounts

#### Scenario: Malformed month is rejected

- **WHEN** the user requests the summary with month `2026-13`
- **THEN** the system responds `422 Unprocessable Entity` and no aggregate is returned

### Requirement: Month-over-month variation without division by zero

The system SHALL accompany Ingresos del mes, Gastos del mes, and Ahorro del mes with the percentage variation against the previous calendar month, computed as `((actual - anterior) / anterior) * 100`, SHALL return the variation as `null` when the previous month is zero and the current value is not, and SHALL return `0` when both months are zero.

#### Scenario: Variation against the previous month

- **GIVEN** previous-month income of `$ 1.000.000` and current-month income of `$ 1.150.000`
- **WHEN** the user requests the current month's summary
- **THEN** the income variation is `15`

#### Scenario: No previous-month data yields a null variation

- **GIVEN** previous-month income of `$ 0` and current-month income of `$ 500.000`
- **WHEN** the user requests the current month's summary
- **THEN** the income variation is `null`

#### Scenario: Two empty months yield zero variation

- **GIVEN** income of `$ 0` in both the current and the previous month
- **WHEN** the user requests the current month's summary
- **THEN** the income variation is `0`

### Requirement: Continuous monthly evolution series

The system SHALL return, for the six calendar months ending at the selected month, an ordered series in which each entry carries the month and that month's income and expense totals in ARS, and months without movements SHALL appear explicitly with zero totals so the series stays continuous with no gaps.

#### Scenario: The series spans six months ending at the selected month

- **WHEN** the user requests the evolution for `2026-12`
- **THEN** the series covers `2026-07` through `2026-12` in chronological order

#### Scenario: Months without movements are explicit zeros

- **GIVEN** no movements at all in September 2026
- **WHEN** the user requests an evolution series that includes `2026-09`
- **THEN** the series carries a `2026-09` entry with income `0` and expenses `0`

#### Scenario: Each entry matches the month's movements

- **GIVEN** income totalling `$ 1.150.000` and expenses totalling `$ 400.000` in one month of the window
- **WHEN** the evolution series is returned
- **THEN** that month's entry carries income `1150000` and expenses `400000`

### Requirement: Expense distribution by category for the selected month

For the selected month the system SHALL return the expense movements grouped by expense category, ordered by spent amount descending, each entry carrying the category's identity and color, the spent amount in ARS, and the percentage of the month's total spending, and SHALL return an empty list when the month has no expenses.

#### Scenario: Segments are ordered by spend with percentages

- **GIVEN** expenses in three categories totalling `$ 100`, `$ 300`, and `$ 600` in the month
- **WHEN** the user requests the distribution
- **THEN** the entries are ordered `$ 600`, `$ 300`, `$ 100` and each carries its percentage of the `$ 1.000` total

#### Scenario: Categories without spending are absent

- **GIVEN** an expense category with no expense movements in the month
- **WHEN** the user requests the distribution
- **THEN** that category does not appear among the entries

#### Scenario: A month without expenses returns an empty list

- **GIVEN** no expense movements in the selected month
- **WHEN** the user requests the distribution
- **THEN** the response is an empty list

### Requirement: Dashboard screen

The SPA SHALL provide a dashboard screen that, for a month chosen with a month selector defaulting to the current calendar month, presents the four KPI cards, the monthly income-vs-expense area chart, the expense-by-category donut with its legend, and up to the five latest movements of the selected month — each showing its category icon, account badge, and signed amount — with every amount formatted in ARS and the panels reflowing to stacked columns on narrow viewports.

#### Scenario: The dashboard opens on the current month

- **WHEN** a user with history opens the dashboard
- **THEN** the view presents the current calendar month by default

#### Scenario: KPI cards render amounts and variation pills

- **WHEN** the month's summary is presented
- **THEN** the four cards show their amounts in ARS, and the income, expense, and savings cards show a green pill for a favorable variation, a red pill for an unfavorable one, or a neutral pill when the variation is `null`

#### Scenario: The evolution chart renders the series

- **WHEN** the evolution series is presented
- **THEN** income and expense are drawn over the six months, the axis abbreviates large amounts, and hovering a month reveals its exact ARS totals in a tooltip

#### Scenario: The donut renders the distribution

- **WHEN** the month's expense distribution is presented
- **THEN** segments are drawn ordered by spend and the legend lists each category with its percentage

#### Scenario: Latest movements render identity and amounts

- **GIVEN** more than five movements in the selected month
- **WHEN** the dashboard is presented
- **THEN** the block lists the five latest movements of that month, each with its category icon, account badge, and signed amount in ARS

#### Scenario: Month selection refreshes the whole view

- **WHEN** the user moves the selector to a different month
- **THEN** the cards, both charts, and the latest-movements block all present that month

#### Scenario: Narrow viewports stack the panels

- **WHEN** the viewport is below desktop width
- **THEN** the KPI cards and chart panels reflow into stacked columns without horizontal scrolling

### Requirement: Dashboard empty states

The SPA SHALL keep the dashboard useful without history: for a user with no movements it SHALL present a friendly empty state with a direct call to action to register the first movement, and for a month without expenses it SHALL present the donut's explicit no-data state instead of a blank panel.

#### Scenario: A user without movements sees the empty state

- **GIVEN** a registered user whose only account is the initial empty one
- **WHEN** they open the dashboard
- **THEN** the screen presents a friendly empty state with a direct call to action to register the first movement

#### Scenario: A month without expenses shows the donut's no-data state

- **GIVEN** a month with income but no expenses
- **WHEN** the dashboard presents that month
- **THEN** the donut panel states there are no expenses to distribute instead of rendering an empty chart
