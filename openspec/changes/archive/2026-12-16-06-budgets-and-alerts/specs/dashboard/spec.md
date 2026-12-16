# Spec Delta

## MODIFIED Requirements

### Requirement: Dashboard screen

The SPA SHALL provide a dashboard screen that, for a month chosen with a month selector defaulting to the current calendar month, presents the four KPI cards, the monthly income-vs-expense area chart, the expense-by-category donut with its legend, up to the five latest movements of the selected month — each showing its category icon, account badge, and signed amount — and the budget alerts panel, with the latest movements and the budget alerts sharing a two-column row on desktop, every amount formatted in ARS, and the panels reflowing to stacked columns on narrow viewports.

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

#### Scenario: The bottom row pairs movements with budget alerts

- **WHEN** the dashboard is presented on a desktop viewport
- **THEN** the latest movements and the budget alerts panel render side by side in a two-column row

#### Scenario: Month selection refreshes the whole view

- **WHEN** the user moves the selector to a different month
- **THEN** the cards, both charts, the latest-movements block, and the budget alerts panel all present that month

#### Scenario: Narrow viewports stack the panels

- **WHEN** the viewport is below desktop width
- **THEN** the KPI cards and chart panels reflow into stacked columns without horizontal scrolling

## ADDED Requirements

### Requirement: Budget alerts panel presents the month's alerting budgets

The SPA SHALL present on the dashboard a budget alerts panel that lists the selected month's budgets in `warning` or `exceeded` state, each with its category identity, its spent versus limit amounts in ARS, and its semantic progress bar, SHALL present an all-clear state when no budget of the month is alerting, and SHALL offer a path from the panel to the budgets screen.

#### Scenario: Alerting budgets are listed

- **GIVEN** the selected month has budgets in the `ok`, `warning`, and `exceeded` states
- **WHEN** the panel is presented
- **THEN** the `warning` and `exceeded` budgets appear each with its category icon and name, its amounts in ARS, and its amber or red progress bar, and the `ok` budgets do not appear

#### Scenario: The panel follows the month selector

- **WHEN** the user moves the dashboard's month selector to another month
- **THEN** the panel presents that month's alerting budgets

#### Scenario: No alerting budgets shows the all-clear state

- **GIVEN** the selected month's budgets are all in the `ok` state, or the month has no budgets
- **WHEN** the panel is presented
- **THEN** it shows an all-clear state that links to the budgets screen

#### Scenario: Saving a movement refreshes the panel

- **GIVEN** the panel listing a category's alerting budget
- **WHEN** the user saves a movement that changes that category's month spending
- **THEN** the panel reflects the new progress without a manual reload
