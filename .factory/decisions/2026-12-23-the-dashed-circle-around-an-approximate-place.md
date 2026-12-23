# The dashed circle around an approximate place

Recorded 2026-12-23 by the software factory, job `5d1a907c-682d-4a81-9c21-2e0ab114fe0d`.

## Context

The circle means around here and is not a measured distance.

## Decision

It is a marker area:<listing id> with level behind and testID map-area: under all pins, no taps, hidden from screen readers. It is 128 wide on screen at every zoom, and wider only when the chosen pill needs it (areaSize in groups.logic.ts). MapArea adds it after the pins, only while an approximate pin is chosen, so not with an open list or without a map.

## Consequences

It never counts for groups, overlaps or hidden pins. Marker levels are zIndex 0, 1 and 2 (levelZIndex in street-map.types.ts). Below 0 a marker goes behind the web map's canvas. In tests, find it with includeHiddenElements: true, and leave area: ids out when counting pins.
