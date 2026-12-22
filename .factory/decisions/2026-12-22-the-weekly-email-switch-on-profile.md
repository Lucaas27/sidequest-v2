# The weekly email switch on Profile

Recorded 2026-12-22 by the software factory, job `aac84a51-6ca7-44a2-b0ec-8c15125ba12d`.

## Context

The server holds the only copy of the choice, and an email link can change it while the app is open.

## Decision

useWeeklyEmail in apps/mobile/src/features/profile/use-weekly-email.ts reads it on focus and when the app becomes active, and sends changes with weeklyEmail() and setWeeklyEmail() from auth.ts. Only the newest call's answer counts. A first read that fails shows a message under the switch; a later one that fails keeps what is known. setWeeklyEmail was removed from packages/shared; the old PhoneState.weeklyEmail field stays for syncing only.

## Consequences

The server's townSlug changes only when the switch is tapped, not when the person picks another town. A job that makes the email follow the town must send a new PUT when the town changes and the email is on.
