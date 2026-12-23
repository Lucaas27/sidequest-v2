# The icon for an approximate place

Recorded 2026-12-23 by the software factory, job `363b126c-0535-4bd4-b10a-5ffac700a289`.

## Context

Lucide's CircleDotDashed has other dashes and a smaller dot than the mockup.

## Decision

map.screen.tsx draws ApproximatePlace with createLucideIcon in the mockup's shape. PlaceNote shows it with words that wrap beside it, on the card and in the list.

## Consequences

Use PlaceNote for any other line about the place on the Map.
