# Map screen tests with a server address

Recorded 2026-12-21 by the software factory, job `a490a913-d7ef-4424-9692-963ada2b42f5`.

## Context

Map tests need real-clock listings and a stand-in server that tells the town's ask from an area search.

## Decision

In map.screen.test.tsx, listings are made 'on now' with start toUkDateTime(now - 1h) and end toUkDateTime(now + 2h), so the Today chip always shows them (plain toISOString fails the UkDateTime shape). The stand-in answers km=25 with the town's listings and any other km with a listing placed at the asked lat/lng. With the default 390x480 test map, move('east') twice and the area ask uses km=1.6.

## Consequences

Run lone map tests with --testTimeout=120000; the first test in a run can hit the 5 s cold-start timeout.
