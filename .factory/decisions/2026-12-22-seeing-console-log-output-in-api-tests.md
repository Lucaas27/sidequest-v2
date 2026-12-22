# Seeing console.log output in API tests

Recorded 2026-12-22 by the software factory, job `266a6d4a-2092-44d2-9334-74192ba95d32`.

## Context

vitest in apps/api hides console output of passing tests.

## Decision

Run npx vitest run <file> --silent=false when you need to print something, for example the text of an email from the fake mailer for a proof file.

## Consequences

Delete any throwaway proof test before committing.
