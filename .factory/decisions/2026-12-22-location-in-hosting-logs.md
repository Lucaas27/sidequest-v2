# Location in hosting logs

Recorded 2026-12-22 by the software factory, job `0f1beed2-3f3a-4707-bc12-2154d4c4ccb7`.

## Context

GET /listings carries lat and lng in its address, and Workers Logs keeps request addresses and headers for up to 7 days.

## Decision

The privacy page says this openly. The logging settings were not changed.

## Consequences

Do not write that location is never stored. If invocation logs are switched off or the request changes, update Your location and How long we keep things.
