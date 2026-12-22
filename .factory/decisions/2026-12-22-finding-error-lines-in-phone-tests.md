# Finding error lines in phone tests

Recorded 2026-12-22 by the software factory, job `aac84a51-6ca7-44a2-b0ec-8c15125ba12d`.

## Context

getByRole('alert') finds nothing for the app's error lines, because their View is not marked accessible. A check that no alert is there therefore always passes.

## Decision

Look for the words with getByText or queryByText.

## Consequences

Do not use queryByRole('alert') to prove that no error shows.
