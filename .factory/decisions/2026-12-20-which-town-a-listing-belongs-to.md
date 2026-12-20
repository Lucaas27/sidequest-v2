# Which town a listing belongs to

Recorded 2026-12-20 by the software factory, job `f1aab6cc-9a61-4fc3-b3cc-16222c7d4a75`.

## Context

Town counts on the website need each listing placed in a town, and listings have no town field.

## Decision

nearestTown(point, towns) in packages/shared place.logic.ts gives the town whose centre is nearest (null for no towns). The website's townWeekendCounts counts listings matching the 'weekend' day chip per nearest town.

## Consequences

Use nearestTown wherever a listing's town is needed, on the phone too.
