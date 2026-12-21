# Saved shows kept copies while the listings load

Recorded 2026-12-21 by the software factory, job `017784ed-9462-48ae-a8e5-005e3aa5211b`.

## Context

With a new town and a slow or missing network, Saved used to show only loading or error.

## Decision

use-saved.ts shows loading or error only when no saved listing is on hand; with copies it shows them.

## Consequences

A forced developer state still wins.
