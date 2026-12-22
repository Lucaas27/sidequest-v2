# How the app's reminders are named and opened

Recorded 2026-12-22 by the software factory, job `03d6fe2f-d289-4140-ba25-340aa5c12d9c`.

## Context

The app must cancel only its own scheduled notifications and open a listing when one is tapped.

## Decision

apps/mobile/src/store/reminders.logic.ts writes each reminder with identifier 'sidequest-reminder:<listing id>', data {listingId}, a DATE trigger and Android channel 'reminders'. reminders.tsx plans with the real clock (new Date()), not useListings().now, and measures distance from the shown town's centre. useReminders() gives {permission: 'on' | 'off' | 'ask' | 'none', openSettings}; 'none' means web.

## Consequences

Other notifications (from a future feature) must use a different identifier prefix so the reminder sync leaves them alone. useListings() now also returns savedReady, false until the kept saved copies are read.
