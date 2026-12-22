# What screen readers hear after a map step

Recorded 2026-12-22 by the software factory, job `c2e2eb5c-be3e-47d1-80df-61bc99ce1660`.

## Context

The map's accessibility actions must say what happened. In Jest, AccessibilityInfo.announceForAccessibility is already a stand-in that keeps its calls between tests.

## Decision

use-map.ts sends every move and zoom action through stepTo, which moves the map, counts a person's move and announces stepText from map.logic.ts: what happened, then the area now on screen. A zoom at the limit (nextZoom gives null) only announces and does not count as a move.

## Consequences

Send new screen reader steps through stepTo and add their words to stepWords. The announced area is where the map is now, while the top bar keeps the name of the last searched area. Call mockClear on the announce spy before each test.
