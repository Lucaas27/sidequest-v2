# Moving between the map camera and the view

Recorded 2026-12-22 by the software factory, job `7caeb7ca-37fe-45bf-9f3d-99f72328bb2d`.

## Context

The street map stretches places away from the equator (Mercator), while project and panView use a flat picture. A flat shift would not come back to exactly the same centre.

## Decision

viewFromCamera and cameraForView shift the centre with Mercator maths at the camera's zoom. pxPerKm is taken at the latitude of the uncovered part's centre. MapFrame is { width, height, top, bottom } in points.

## Consequences

Use these two functions for every change between camera and view, and never add the bar offset by hand. zoomFor(view.pxPerKm, view.center.lat) gives the camera's zoom back.
