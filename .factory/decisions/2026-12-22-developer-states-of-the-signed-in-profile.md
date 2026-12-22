# Developer states of the signed-in Profile

Recorded 2026-12-22 by the software factory, job `cd6ad1aa-c96a-4f5e-b245-5f489ccbda1f`.

## Context

Accounts are always off on web, so the signed-in page cannot be reached there.

## Decision

/profile?account=signed-in|delete|deleting|delete-no-network|delete-failed shows a fixed state from accountPreviews in profile.logic.ts when devEnabled(). Taps there only change the account parameter; Sign out clears it. Nothing is sent.

## Consequences

Add a new state to accountPreviews and to accountStates in dev.screen.tsx.
