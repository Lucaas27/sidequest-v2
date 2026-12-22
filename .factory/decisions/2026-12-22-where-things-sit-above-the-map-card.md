# Where things sit above the Map card

Recorded 2026-12-22 by the software factory, job `1235d6d8-8fa8-4c9b-83e5-7ec3d943b2f3`.

## Context

The credit wraps with large text or on a narrow phone, and must never cover a button.

## Decision

map.screen.tsx stacks the card, the credit, then the buttons, with creditGap (4) between each. The credit's measured height is MapLayout.credit, shown to the screen as view.creditHeight. It is not part of covered.bottom, so searches and counts are unchanged.

## Consequences

Place anything new above the card from buttonsBottom, never from the card's height alone. Keep the credit outside the status branches so it shows in every state.
