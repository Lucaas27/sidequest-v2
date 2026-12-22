# Live app settings follow the test version

Recorded 2026-12-22 by the software factory, job `efae263b-9c00-47ad-ba20-6a064e422ac5`.

## Context

Sign-in and the Thursday email are on in both API configs.

## Decision

wrangler.production.jsonc has AUTH_ENABLED true and the same triggers as wrangler.jsonc, and no VIATOR_BASE_URL, so the live Viator address is used. A test compares them. Changes to this file go live with a Release, while keys go live with Set up production.

## Consequences

Change the schedule in both files together. Both versions share the Resend limit of 100 emails a day and each has its own weekly cap of 80, so keep the caps together below 100 minus the sign-in emails once both have many people.
