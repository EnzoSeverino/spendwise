# User Authentication Specification

## Purpose

Establishes how SpendWise users prove their identity — email/password registration and login, JWT-protected access to API resources, and the SPA session behaviors around them (forms, route guards, logout).

## Requirements

### Requirement: Email and password registration

The system SHALL let a visitor create an account with a full name, an email address, and a password, validating the email format and a minimum password length of 8 characters, and SHALL respond `409 Conflict` when the email is already registered.

#### Scenario: Successful registration

- **WHEN** a visitor submits a valid full name, an unused email, and a password of at least 8 characters to the registration endpoint
- **THEN** the system creates the user account and responds `201 Created` with the user's profile and a valid session token, so no separate login is required

#### Scenario: Duplicate email is rejected

- **GIVEN** an account already exists with a given email
- **WHEN** a visitor registers with that same email
- **THEN** the system responds `409 Conflict` and no new account is created

#### Scenario: Invalid input is rejected

- **WHEN** a visitor registers with a malformed email or a password shorter than 8 characters
- **THEN** the system responds `422 Unprocessable Entity` and no account is created

### Requirement: Passwords are stored hashed

The system SHALL persist only a salted hash of each user's password, never a recoverable form of the password itself.

#### Scenario: Registration stores a verifiable hash

- **WHEN** a user registers with a given password
- **THEN** the stored credential can verify that password on login while no plain-text or reversible representation of it is persisted

### Requirement: Login with generic failure

The system SHALL issue a session token for a valid email/password pair, and SHALL answer every invalid attempt — wrong password or unknown email — with the same generic error, without revealing whether the email exists.

#### Scenario: Successful login

- **WHEN** a registered user submits their correct email and password
- **THEN** the system responds `200 OK` with the user's profile and a session token

#### Scenario: Wrong password

- **GIVEN** an account exists with a given email
- **WHEN** a user submits that email with a wrong password
- **THEN** the system responds `401 Unauthorized` with a generic invalid-credentials error that does not indicate whether the email is registered

#### Scenario: Unknown email

- **WHEN** a user submits an email that has no account
- **THEN** the system responds `401 Unauthorized` with the same generic invalid-credentials error as for a wrong password

### Requirement: Token-protected API resources

The system SHALL require a valid, unexpired session token on protected API resources, deriving the acting user's identity exclusively from the token and never from client-supplied identifiers.

#### Scenario: Valid token grants access

- **WHEN** a request to a protected resource carries a valid, unexpired session token
- **THEN** the system responds with that resource acting as the token's user

#### Scenario: Missing token is rejected

- **WHEN** a request to a protected resource carries no token
- **THEN** the system responds `401 Unauthorized`

#### Scenario: Invalid or expired token is rejected

- **WHEN** a request to a protected resource carries a malformed, forged, or expired token
- **THEN** the system responds `401 Unauthorized`

### Requirement: Current user identification

The system SHALL expose a protected endpoint that returns the authenticated user's own profile — id, full name, email, and whether the account is the demo — so clients can render session state without resending credentials.

#### Scenario: Profile of the authenticated user

- **WHEN** the current-user endpoint is called with a valid session token
- **THEN** the system responds `200 OK` with the profile of the token's user, including the demo flag

#### Scenario: Anonymous current-user request

- **WHEN** the current-user endpoint is called without a token
- **THEN** the system responds `401 Unauthorized`

### Requirement: SPA session flows

The SPA SHALL offer login and registration screens, keep internal routes reachable only with a valid session, and end sessions cleanly on logout.

#### Scenario: Anonymous visitor is redirected to login

- **WHEN** a visitor without a valid session opens an internal route such as `/dashboard`
- **THEN** the SPA redirects them to the login screen

#### Scenario: Registration enters the app

- **WHEN** a visitor completes the registration form successfully
- **THEN** the SPA enters a session with the returned token and navigates to the protected area

#### Scenario: Login enters the app

- **WHEN** a user completes the login form successfully
- **THEN** the SPA enters a session with the returned token and navigates to the protected area

#### Scenario: Logout ends the session

- **WHEN** a logged-in user logs out
- **THEN** the SPA discards the stored token, clears cached data from memory, and returns to the login screen

#### Scenario: Auth errors are surfaced in the forms

- **WHEN** the backend rejects a login or registration attempt
- **THEN** the SPA shows the backend's error message on the form without navigating away
