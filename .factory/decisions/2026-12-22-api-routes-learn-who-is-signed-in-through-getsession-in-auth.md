# API routes learn who is signed in through getSession in auth.ts

Recorded 2026-12-22 by the software factory, job `292e5b92-e46f-4f31-99a7-b20bfb558704`.

## Context

Routes need the signed-in person but may not import Better Auth.

## Decision

createAuth now returns {handler, getSession(headers)} and auth.ts exports getSession(auth, headers) giving {userId} or null (always null while sign-in is off). index.ts hands routes a signedIn(headers) function, as accountRoute({database, signedIn}) does. accountRoute answers 401 {error: 'sign_in_needed'} for anything under /account/ without a session.

## Consequences

A new signed-in route takes signedIn the same way, or is mounted under /account/ in account.route.ts to get the check for free.
