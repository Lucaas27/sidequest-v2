# Running one Explore screen test on its own

Recorded 2026-12-21 by the software factory, job `c6550a0d-6f69-45a7-b889-ad5a6c808ae1`.

## Context

Running a single screen test with jest -t timed out after 5 seconds, because the first test in a run pays for the cold start of the router.

## Decision

When running one screen test alone to see it fail, add --testTimeout=120000. The whole file passes with the normal timeout.

## Consequences

A 'Exceeded timeout of 5000 ms' on a lone test is not the real failure; rerun with the longer timeout to see the real reason.
