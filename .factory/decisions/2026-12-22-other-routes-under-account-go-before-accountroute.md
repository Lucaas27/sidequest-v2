# Other routes under /account go before accountRoute

Recorded 2026-12-22 by the software factory, job `574c45b2-97ae-4ae4-9ca2-137f87ccb315`.

## Context

accountRoute checks the session for every /account/* address, so a route added after it would look the person up twice.

## Decision

weeklyEmailRoute is wired before accountRoute in apps/api/src/index.ts and checks the session itself on its own address only. Both are given the same signedIn function, which calls auth() only when a request comes in.

## Consequences

Wire new /account/... routes the same way. The public /weekly-email/unsubscribe address is outside /account, so it is not covered by either check.
