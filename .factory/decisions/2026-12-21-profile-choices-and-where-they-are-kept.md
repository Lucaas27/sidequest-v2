# Profile choices and where they are kept

Recorded 2026-12-21 by the software factory, job `e8ab59da-5614-4d14-bfd8-e747c64060c5`.

## Context

Profile changes the town, location, budget, distance, moods, family picks first and reminder hours.

## Decision

Profile writes the same PhoneState fields Explore reads: townSlug, useLocation, and filters.budget/maxKm/moods through chooseFilter. setReminderHours(state, hours) in packages/shared phone-state.logic.ts accepts only reminderChoices [1, 2, 4]. setFamilyFirst(state, on) sets both filters.familyFirst (what Explore sorts by) and PhoneState.familyFirst. PhoneState.moods is left alone. weeklyEmail is never switched on while accounts are not live.

## Consequences

When accounts arrive, switching the weekly email on should go through a new updater that checks for an account. Saved already reads reminderHours, so reminders follow Profile.
