# Client addresses in API tests that sign in

Recorded 2026-12-22 by the software factory, job `a3528ca7-f27d-4a5e-80ad-70816d4e4262`.

## Context

The sign-in limit stays on in tests and counts by cf-connecting-ip. Requests without the header all share one count.

## Decision

Use signedIn() from apps/api/test/signed-in.ts, or send cf-connecting-ip with nextAddress() from apps/api/test/addresses.ts. To act as if time passed, lower lastRequest in the rateLimit table.

## Consequences

Never switch the limit off in a test. wrangler dev accepts a cf-connecting-ip header from curl, so the limit can be tried locally.
