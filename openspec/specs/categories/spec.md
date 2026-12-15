# Categories Specification

## Purpose

Per-user expense and income categories that classify every movement — a typed, colored, icon-labeled taxonomy owned by each user, seeded with a default set, with a safe lifecycle that preserves historical reporting.

## Requirements

### Requirement: Categories are private to their owner

The system SHALL expose every category only to the user who owns it, deriving ownership exclusively from the authenticated session, and SHALL answer any request for a category that is unknown or belongs to another user with `404 Not Found` without revealing whether the category exists elsewhere.

#### Scenario: Listing returns only own categories

- **GIVEN** users A and B each own categories
- **WHEN** user A lists their categories
- **THEN** the response contains only categories owned by user A

#### Scenario: Foreign category id is rejected

- **GIVEN** a category owned by user B
- **WHEN** user A requests, updates, or deletes it by id
- **THEN** the system responds `404 Not Found` and the category is unchanged

### Requirement: Category creation with a fixed type

The system SHALL let an authenticated user create a category by providing a name, a type of exactly `expense` or `income`, a color, and an icon from the allowed catalog, rejecting any other type or an unknown icon with `422 Unprocessable Entity`.

#### Scenario: Successful creation

- **WHEN** a user creates a category with a valid name, type, color, and icon
- **THEN** the system responds `201 Created` with the category's data, owned by that user

#### Scenario: Invalid type is rejected

- **WHEN** a user creates a category whose type is not `expense` or `income`
- **THEN** the system responds `422 Unprocessable Entity` and no category is created

### Requirement: Active category names are unique per user and type

The system SHALL NOT allow a user to keep two active categories with the same name and the same type, comparing case-insensitively, and SHALL reject a duplicate with `409 Conflict`.

#### Scenario: Duplicate name within the same type is rejected

- **GIVEN** a user has an active expense category named "Compras"
- **WHEN** the user creates another expense category named "compras"
- **THEN** the system responds `409 Conflict` and no category is created

#### Scenario: The same name is allowed across types

- **GIVEN** a user has an active expense category named "Extra"
- **WHEN** the user creates an income category named "extra"
- **THEN** the system responds `201 Created`

### Requirement: Safe category deletion

The system SHALL delete a category that has no transaction or budget history physically, and SHALL archive a category that has history by marking it inactive — preserving past charts and reports — and the default category listing SHALL exclude archived categories.

#### Scenario: Unused category is deleted physically

- **GIVEN** a category with no transactions or budgets
- **WHEN** its owner deletes it
- **THEN** the category is permanently removed and no longer appears in the listing

#### Scenario: Category with history is archived instead

- **GIVEN** a category with associated transactions or budgets
- **WHEN** its owner deletes it
- **THEN** the category is marked inactive, its historical data stays intact, and it disappears from the default listing

#### Scenario: Archived categories are excluded from the listing

- **GIVEN** a user has active and archived categories
- **WHEN** the user lists their categories
- **THEN** the response contains only the active categories

### Requirement: Category editing keeps its type

The system SHALL let a category's owner update its name, color, and icon, and SHALL NOT allow changing a category's type after creation, rejecting an update that changes it with `422 Unprocessable Entity`.

#### Scenario: Successful update

- **WHEN** the owner updates a category's name, color, or icon with valid values
- **THEN** the change is persisted and returned

#### Scenario: Type change is rejected

- **WHEN** the owner submits an update that changes the category's type
- **THEN** the system responds `422 Unprocessable Entity` and the category is unchanged

### Requirement: Default category set per user

The system SHALL create for every new user, upon successful registration, their own copy of the default category set — eight expense categories and three income categories, each with its default color and icon — which the user may customize without affecting any other user's copy.

#### Scenario: Registration provisions the default set

- **WHEN** a visitor completes registration successfully
- **THEN** the new user owns eleven active default categories: eight of type `expense` and three of type `income`, each with its default color and icon

#### Scenario: Each user owns an independent copy

- **GIVEN** two users registered with the default set
- **WHEN** one user renames or recolors one of their default categories
- **THEN** the other user's copy is unchanged

### Requirement: Category management screen

The SPA SHALL provide a categories screen that shows the user's active categories grouped into Gastos and Ingresos, each rendered with its icon and color, and offers creation, editing, and deletion, surfacing the backend's errors without navigating away.

#### Scenario: Grouped listing with icons and colors

- **WHEN** a user opens the categories screen
- **THEN** active categories appear grouped by type — Gastos and Ingresos — each showing its icon and color

#### Scenario: Creating a category from the screen

- **WHEN** the user submits the category form with a name, type, color, and icon
- **THEN** the new category appears in its type's group

#### Scenario: Backend errors are surfaced on the form

- **WHEN** the backend rejects a category submission, such as a duplicate name within the type
- **THEN** the SPA shows the backend's error message on the form without navigating away

#### Scenario: Deleting an unused category from the screen

- **WHEN** the user deletes a category that has no movements and confirms
- **THEN** the category disappears from its group
