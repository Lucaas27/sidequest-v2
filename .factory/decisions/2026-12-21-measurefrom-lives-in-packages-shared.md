# measureFrom lives in packages/shared

Recorded 2026-12-21 by the software factory, job `0d2f1c23-8c21-47be-87ec-b9e3c68c4af7`.

## Context

Explore and the quiz must measure distances from the same point, and features may not import each other.

## Decision

measureFrom(town, phone, towns) moved from explore.logic.ts to packages/shared/src/place.logic.ts and is imported from @app/shared.

## Consequences

Map and Saved should import measureFrom from @app/shared, together with the town filter nearestTown(listing, towns)?.slug === town.slug, so their counts and distances match Explore.
