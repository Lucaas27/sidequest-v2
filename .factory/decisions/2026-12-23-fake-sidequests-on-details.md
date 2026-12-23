# Fake sidequests on Details

Recorded 2026-12-23 by the software factory, job `9bd25bb1-f83b-409a-a8f1-6fb67baa1408`.

## Context

Tapping a sidequest in a developer preview used to open the page that says it has gone.

## Decision

useDetails also looks in the current preview's listings. A fake one always opens, and is never saved or counted towards the day's free picks.

## Consequences

On Details, use real (not listing) for anything that writes to the phone or account.
