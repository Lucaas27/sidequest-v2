# A marker behind the pins has a box of one point on phones

Recorded 2026-12-23 by the software factory, job `5d1a907c-682d-4a81-9c21-2e0ab114fe0d`.

## Context

On iPhone and Android the map library puts each marker in a box that takes touches whatever the node's pointerEvents say. The newest box gets touches first, whatever its zIndex, so a 128 wide box would block the pins on it.

## Decision

In street-map.tsx a marker with level behind sits in a 1 by 1 box, and its picture reaches out to the right and down. The marker's offset, (1 - size) / 2, centres the picture. So a behind marker must give its size, and its anchor is always center.

## Consequences

Do not make the box as large as the picture. Do not let the picture reach out to the left or up, because Android draws markers in a layer that can cut that off. The web version does not need size: it sets pointer-events none and aria-hidden on the library's own element.
