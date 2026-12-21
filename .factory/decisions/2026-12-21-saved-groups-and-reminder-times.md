# Saved groups and reminder times

Recorded 2026-12-21 by the software factory, job `bd2363de-98dc-4392-b5ff-3f173492c3d0`.

## Context

Saved shows when each reminder comes, and later the phone schedules those notifications.

## Decision

packages/shared/src/saved.logic.ts has savedGroups(listings, savedIds, now, hours=2), which returns {count, startsSoon, tonight, weekend, later}, plus reminderAt(listing, hours), reminderText(listing, hours, now) and startsInText(listing, now). A reminder that would come before 08:00 UK time moves to 20:00 the evening before. reminderText is null when there is no date or the reminder time has passed. Today reads 'Reminder at 19:00', the coming week 'Reminder Sat at 12:00' and later dates 'Reminder Mon 28 Dec at 17:00'. Ended listings are left out.

## Consequences

When notifications are scheduled, use reminderAt so the phone fires at exactly the time Saved shows. The hours come from PhoneState.reminderHours, which Profile changes.
