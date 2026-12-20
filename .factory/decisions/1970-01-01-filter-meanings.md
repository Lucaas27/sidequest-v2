# Filter meanings

Recorded 1970-01-01 by the software factory, job `6c86c3dc-618c-47fd-9e12-3140234de201`.

## Context

The pills need exact rules.

## Decision

'Under £20' means less than £20 (a £20 listing is left out). A couple of hours is 3 hours or less (or no end time); a whole day is 5 hours or more; an evening starts at 17:00 or later or is still on after 17:00. Time choices do not remove undated listings. Moods keep a listing that has any chosen mood. Distance is distanceKm from origin, at most maxKm.

## Consequences

Change these only in filter.logic.ts and its tests.
