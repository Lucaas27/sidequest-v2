# Privacy page wording about the map

Recorded 2026-12-22 by the software factory, job `110784e8-c9ed-43e6-86c3-0b20c9bf7917`.

## Context

The privacy page must match what the Map tab really sends out.

## Decision

The section 'The map' in apps/api/src/features/pages/privacy.ts names OpenFreeMap as the only supplier of the streets, and says it learns the area being looked at and the phone's internet address. A test in pages.route.test.ts fixes these words.

## Consequences

If the map uses another supplier, or sends anything else such as the person's exact location, change this section and its test in the same job.
