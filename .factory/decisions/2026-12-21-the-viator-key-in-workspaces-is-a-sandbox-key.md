# The Viator key in workspaces is a sandbox key

Recorded 2026-12-21 by the software factory, job `494c7e69-8fc0-4039-8dac-8435d4a3b542`.

## Context

VIATOR_API_KEY is refused by api.viator.com (401) and works on api.sandbox.viator.com. The sandbox sometimes answers 500.

## Decision

Record fixtures from https://api.sandbox.viator.com/partner with headers exp-api-key, Accept 'application/json;version=2.0' and Accept-Language en-GB, currency GBP. London is destination 737. Retry a 500 a few times. Fixtures live in apps/api/src/features/listings/fixtures/ and are imported as JSON in tests.

## Consequences

The server's Viator base address should be configurable so it can move from sandbox to production when a production key arrives.
