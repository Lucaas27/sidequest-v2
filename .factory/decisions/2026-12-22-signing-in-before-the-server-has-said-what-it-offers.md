# Signing in before the server has said what it offers

Recorded 2026-12-22 by the software factory, job `321016e5-ace6-4dac-8314-cbba45b85bf5`.

## Context

The link can open a closed app, so the code is sent before /sign-in/options answers.

## Decision

In account.tsx a successful signInWithCode with no enabled options yet uses emailOnly options, so status is 'signed-in' at once and stays so if the options call fails.

## Consequences

Until the options answer arrives, apple and google read false.
