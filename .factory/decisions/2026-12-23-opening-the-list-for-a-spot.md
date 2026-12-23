# Opening the list for a spot

Recorded 2026-12-23 by the software factory, job `9bd25bb1-f83b-409a-a8f1-6fb67baa1408`.

## Context

use-map.ts holds the ids of the open spot in openSpot. For now only a developer preview's openSpot sets it.

## Decision

Open the list by calling setOpenSpot with the ids and leave selectedId alone: it is the pin that Close brings back. While the list is open, nothing is chosen (chosen is null). A list that can no longer show is really closed by an effect, so it never comes back by itself.

## Consequences

Anything that resets selectedId should also call setOpenSpot(null). Use chosen, not selected, for what looks chosen on the map or in the card.
