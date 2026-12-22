# The covered street map

Recorded 2026-12-22 by the software factory, job `ec3f702b-b2de-4b68-8576-cd1b60e2e1b4`.

## Context

The message that the map can’t load lies over StreetMap, which must stay mounted at full size.

## Decision

StreetMap takes covered. On phones an always-present View around the map turns off taps and screen readers; on the web the map's box gets visibility hidden, and undefined when not covered. The View with testID map is hidden in map.screen.tsx by the same view.noMap.

## Consequences

Keep the wrapping View in both cases, or the map is made afresh. In tests, find the covered map with includeHiddenElements: true. The message has testID map-no-map.
