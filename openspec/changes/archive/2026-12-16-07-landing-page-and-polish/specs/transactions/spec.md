# Spec Delta

## ADDED Requirements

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
