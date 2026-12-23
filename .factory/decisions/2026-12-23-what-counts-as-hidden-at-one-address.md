# What counts as hidden at one address

Recorded 2026-12-23 by the software factory, job `9f4068d3-7ed7-4955-814b-a510179b0d32`.

## Context

With a tip or a centred pill, the middle of a pin at the chosen pin's own address can fall outside the chosen pill. With large text, such a pin could also join a neighbour first and be drawn away from the address.

## Decision

Something is hidden when its middle is under the chosen mark, or when its spot is within pinTip of the chosen spot. In groupPins, unchosen pins within pinTip of the chosen spot are taken out before joinOverlapping and go straight into the hanging pin. hangsBelow(chosen pins, fontScale) says where it starts: half the round pin for several, half the chosen pill for one approximate pin, 0 for one exact pin.

## Consequences

Everything else at the chosen address always goes into the hanging pin, whichever kinds are mixed and whatever stands nearby. Keep the split before the joining.
