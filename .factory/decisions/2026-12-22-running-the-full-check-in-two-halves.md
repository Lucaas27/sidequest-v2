# Running the full check in two halves

Recorded 2026-12-22 by the software factory, job `110784e8-c9ed-43e6-86c3-0b20c9bf7917`.

## Context

npm run check is slow, and running the phone tests beside the other checks on a two processor machine makes some Profile tests pass their 5 second limit.

## Decision

If the halves are run side by side, run the timed-out Profile tests again on their own afterwards, with the command in the entry about Profile screen tests.

## Consequences

A time limit failure seen only in the side by side run is not a real failure; any other failure is.
