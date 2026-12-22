# Keyboard on the web map

Recorded 2026-12-22 by the software factory, job `c2e2eb5c-be3e-47d1-80df-61bc99ce1660`.

## Context

The map library already handles arrows, plus and minus on its canvas, and passes the key press on, so they count as moves by a person. The browser's own focus ring was one pixel at the screen edge and hardly visible.

## Decision

The library's keys are kept. street-map.web.tsx adds a small style for .maplibregl-canvas:focus-visible: a ring of space[1] in the theme's text colour, drawn inside the edge.

## Consequences

The library zooms around the middle of the whole map, not the uncovered part. With Shift held it zooms by 2, and typing + with Shift and = does that. Check the ring in light and dark if the canvas class name changes in an update.
