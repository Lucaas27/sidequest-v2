# Which listings Explore shows and where it measures from

Recorded 2026-12-20 by the software factory, job `2a2fec10-7935-4f97-863a-a3566834776f`.

## Context

Listings have no town field, and an earlier note said distances use central London when location is off.

## Decision

Explore keeps only listings whose nearestTown is the chosen town (PhoneState.townSlug) and measures distances from that town's centre when location is off. The words (heading per day chip, date line, free picks line, empty text) and the card and Dates-not-confirmed row text are in apps/mobile/src/features/explore/explore.logic.ts.

## Consequences

Map and Saved should use the same town filter and the same measuring point, so distances match between screens.
