# Small zoom differences after a drag

Recorded 2026-12-23 by the software factory, job `dd15f043-4574-43e0-a553-876f3641e06b`.

## Context

zoomToSeparate stops right where pins no longer touch, so a tiny rounding of the zoom by the map could join them again after a drag.

## Decision

settle in use-map.ts keeps the old zoom when the new one differs by less than 0.01 (sameZoom). The marks are memoised on the shown results, the chosen ids, the zoom and the font scale.

## Consequences

Do not store the map's raw zoom in placed.camera. Keep shown and chosenIds memoised, or every drag works the groups out again.
