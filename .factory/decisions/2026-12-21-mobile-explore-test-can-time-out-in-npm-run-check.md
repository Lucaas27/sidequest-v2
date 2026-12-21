# Mobile Explore test can time out in npm run check

Recorded 2026-12-21 by the software factory, job `2c569fde-b632-4a06-b893-f5b19d45f1e2`.

## Context

The first npm run check failed on explore.screen.test.tsx with the 5 s jest timeout, in code this job did not touch; the second run passed.

## Decision

Treat a single 5 s timeout in the first mobile screen test as a cold-start flake and rerun the check before changing anything.

## Consequences

If it fails twice in a row it is a real failure and must be looked at.
