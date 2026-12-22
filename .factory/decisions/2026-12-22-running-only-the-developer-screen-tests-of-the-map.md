# Running only the developer screen tests of the Map

Recorded 2026-12-22 by the software factory, job `ec3f702b-b2de-4b68-8576-cd1b60e2e1b4`.

## Context

With -t "developer screen" the first test also loads the whole app, which took 7 to 10 seconds here and passed the 5 second limit. Every later test then failed with 'Unable to find Map: ...'.

## Decision

Add --testTimeout=20000 on the command line for such a partial run. The full phone test run passed with the normal limit.

## Consequences

If all tests in the group fail together, look for a time limit on the first one before looking for a bug.
