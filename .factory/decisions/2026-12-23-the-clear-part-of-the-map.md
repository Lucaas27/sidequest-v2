# The clear part of the map

Recorded 2026-12-23 by the software factory, job `0b115a4a-056a-4f2e-8658-5e34b0afdc85`.

## Context

covered in the view counts only the top bar and the card, but the credit and the buttons also hide pins.

## Decision

clearFrame in map.logic.ts is the part between the top bar and the buttons. buttonsBottom, creditGap and the button height of 48 are there too, and map.screen.tsx places the buttons with them. The opened spot is centred in this part, because on a short phone the middle of the uncovered part can be behind the buttons.

## Consequences

Use clearFrame when a pin must be seen, and the usual frame for searches and counts. If the buttons change height, change it in map.logic.ts. The message of a failed search is not counted.
