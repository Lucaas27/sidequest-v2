# Profile tests that need someone signed in

Recorded 2026-12-22 by the software factory, job `cd6ad1aa-c96a-4f5e-b245-5f489ccbda1f`.

## Context

Going through the sign-in sheet in every test is slow.

## Decision

In a screen test call server(), then sendLink and signInWithCode from src/auth/auth, then renderRouter: the kept session signs the app in at start. The stand-in server also answers DELETE /account.

## Consequences

Wait for 'Signed in as <email>' before tapping.
