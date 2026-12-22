# No limit on sign-in requests on the API

Recorded 2026-12-22 by the software factory, job `682abe05-ec16-4483-a826-60fd254e4047`.

## Context

Better Auth turns its rate limit on only when NODE_ENV is 'production' at run time, and it was off in wrangler dev even with --define process.env.NODE_ENV. It also falls back to a public default secret when BETTER_AUTH_SECRET is missing.

## Decision

Left as it is and reported to the owner. createAuth sets no rateLimit.

## Consequences

Before production sign-in, set rateLimit in createAuth and refuse to switch on without BETTER_AUTH_SECRET.
