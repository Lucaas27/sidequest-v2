# Better Auth is made on first use in createApp

Recorded 2026-12-22 by the software factory, job `682abe05-ec16-4483-a826-60fd254e4047`.

## Context

With AUTH_ENABLED on in wrangler.jsonc, a test calling exports.default.fetch('/health') started Better Auth, and later sign-in tests in the same file hung until the 5 second limit. It did not hang in wrangler dev.

## Decision

createApp in apps/api/src/index.ts makes auth with auth(), only when a route asks for it. API tests now run with AUTH_ENABLED 'true' from wrangler.jsonc.

## Consequences

Do not call auth() while the app is being set up. A test that needs sign-in off passes AUTH_ENABLED: 'false' to createApp. A sign-in test that times out may follow a request that started Better Auth and ended early.
