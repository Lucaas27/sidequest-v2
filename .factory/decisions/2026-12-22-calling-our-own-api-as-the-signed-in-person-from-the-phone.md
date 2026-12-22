# Calling our own API as the signed-in person from the phone

Recorded 2026-12-22 by the software factory, job `544e2c05-a092-4b89-bf67-326565b9c567`.

## Context

Routes under /account need the session, which is in the phone's keychain.

## Decision

Such calls live in apps/mobile/src/auth/auth.ts (accountState, sendAccountState), with the cookie from the Better Auth client's getCookie(), credentials 'omit' and a 20 second limit. The stand-in server in sign-in-server.fake.ts also answers /account/state and returns `states`, the copies by address.

## Consequences

The phone's 'delete my account' call should be added beside them in the same way.
