# Recorded Viator schedules for tests

Recorded 2026-12-21 by the software factory, job `98b61810-8b04-499a-a7dd-71c7fcadd98c`.

## Context

Tests need real schedule replies.

## Decision

apps/api/src/features/listings/fixtures/viator-leeds-schedules.json holds the schedules of the four Leeds products, recorded from the sandbox on 2026-12-21 with pricingDetails and operatingHours removed. 172733P1 runs every Saturday at 11:00 (no end date), 460391P3 runs Fri and Sat 18:30 and 20:00 with 25 and 26 Dec sold out, 3891P93 and 450425P4 are opening-hours only. providersFetch in listings.route.test.ts answers /availability/schedules/{code} from it.

## Consequences

To date a recorded product in a route test, answer its schedules call with 172733P1's schedule and its productCode swapped in.
