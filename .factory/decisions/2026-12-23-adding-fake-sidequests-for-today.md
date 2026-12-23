# Adding fake sidequests for today

Recorded 2026-12-23 by the software factory, job `363b126c-0535-4bd4-b10a-5ffac700a289`.

## Context

The group and approx previews both need listings for the current day and town.

## Decision

todayListing in packages/shared/src/dev.ts turns a short TodayItem into a listing. approx: true makes it a Viator tour with a From price, approxPlace and a meeting point starting Visits. approxChosen and approxSpot are the ids to use.

## Consequences

Add new Map preview data as TodayItem lists and test it with expectAllToday in dev.test.ts.
