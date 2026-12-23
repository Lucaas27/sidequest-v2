# Checking pin places in the web build

Recorded 2026-12-23 by the software factory, job `00164bf2-17e7-4e2a-b207-374ed06d18cc`.

## Context

The page does not show the camera, and the web build has no large text setting.

## Decision

In a copy of the repository under /tmp, make street-map.web.tsx also put the camera from onSettle, the markers and the map on globalThis. Move the map with jumpTo(place, { originalEvent: {} }), which counts as a person's move. For large text, change fontScale in react-native-web's Dimensions file in the copy and enlarge the words of the pins with CSS.

## Consequences

Measure from the middle of the map's own box, not the window: the tab bar makes the map shorter. Up to 0.7 px of difference is normal, because the library rounds markers to whole pixels. Pair pins with places by position, because the page's order differs from the markers' order.
