# How the tip of a price pin is drawn

Recorded 2026-12-23 by the software factory, job `00164bf2-17e7-4e2a-b207-374ed06d18cc`.

## Context

The tip's point must be exactly on the spot, with no line between pill and tip.

## Decision

The tip (testID map-pin-tip) is a 9 by 9 square turned 45 degrees inside the pill (testID map-pin-pill), before the words. The Pressable has pinTip as bottom padding, so its bottom middle is the point. The tip's bottom is worked out from tipSide, pinTip and the pill's edge width.

## Consequences

If the pill's edge gets another width, or a pin has no tip, change this together with the padding. The test helper tipOf in map.screen.test.tsx checks where the point is.
