# Shape of a price pin on the street map

Recorded 2026-12-22 by the software factory, job `afe6e4cd-e7ac-404b-b2bf-7ce5966630c3`.

## Context

On the web the map wraps each pin in its own box, which takes taps even where the pin's box is see-through.

## Decision

Pin in map.screen.tsx is one Pressable of at least 44 by 44, no wider than its pill, with the pill at the bottom. The chosen pin is raised with onTop, and the order of the pins never changes.

## Consequences

Do not wrap a pin in a wider box, or it blocks its neighbours. Pins close together now overlap, since spreadPins is gone; groups should solve that. A pointed tip must end at the bottom middle of the Pressable.
