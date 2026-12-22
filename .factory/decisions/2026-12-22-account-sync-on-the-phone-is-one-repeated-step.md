# Account sync on the phone is one repeated step

Recorded 2026-12-22 by the software factory, job `544e2c05-a092-4b89-bf67-326565b9c567`.

## Context

Job 9 of 'Free accounts, the daily limit and reminders' built apps/mobile/src/store/account-sync.tsx.

## Decision

<AccountSync /> in app/_layout.tsx renders nothing. Every sync does GET, join, apply to the phone, then PUT only if the account lacks something, never a blind PUT. It runs on sign-in, at start, when the app becomes active, 2 seconds (sendAfterMs) after a change, and at once when the app goes to the background with a change waiting. Failures are console.warn and wait for the next of those. The phone remembers KeptSync (packages/shared) under sidequest.accountSync.v1.

## Consequences

A new preference that should follow the person goes in AccountState, mergeAccountState, phoneFromAccount and choicesKey in account-sync.logic.ts. Signing in as someone else on the same phone adds what is on the phone to that account too. Tests that count fetch calls while signed in must filter by address.
