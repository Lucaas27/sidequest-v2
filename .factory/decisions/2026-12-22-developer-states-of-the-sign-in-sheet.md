# Developer states of the sign-in sheet

Recorded 2026-12-22 by the software factory, job `f9dd6b8d-5a81-4d9c-8582-1654e06eeaa7`.

## Context

Accounts are always off on web, so the sheet's steps cannot be reached there.

## Decision

/profile?signIn=email|code|wrong-code|no-network|soon shows a fixed state from signInPreviews when devEnabled(). Only closing works in a preview; it clears the signIn parameter so the same state can be opened again.

## Consequences

Add a new state to signInPreviews and to signInStates in dev.screen.tsx.
