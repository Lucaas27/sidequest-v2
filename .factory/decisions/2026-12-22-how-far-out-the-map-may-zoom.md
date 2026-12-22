# How far out the map may zoom

Recorded 2026-12-22 by the software factory, job `7caeb7ca-37fe-45bf-9f3d-99f72328bb2d`.

## Context

The server searches at most 50 km from a point (ListingsQuery), and scale depends on latitude and screen size.

## Decision

minMapZoom(view) gives the lowest zoom for that view's size and latitude; maxMapZoom is 18. The 50 km is measured at the scale of the view's centre.

## Consequences

Work minMapZoom out again when the size, the bars or the latitude change. If the server's limit changes, change maxHalfDiagonalKm in map.logic.ts and searchKm in the phone app too.
