# Log line of the weekly send

Recorded 2026-12-22 by the software factory, job `5ca1d320-3d4b-4c9d-a34b-09c19f704e01`.

## Context

The owner needs to see what happened on a Thursday without any address in the logs.

## Decision

Each run that did something logs one JSON line with kind weekly-email, week, town, outcome (prepared, nothing-on, listings-failed, not-written, sent, refused, unknown) and counts. Errors from sendMany are dropped, because they can hold an address.

## Consequences

Use console.log for these, not console.error, which would become a Slack message. Never add an address, user id or token.
