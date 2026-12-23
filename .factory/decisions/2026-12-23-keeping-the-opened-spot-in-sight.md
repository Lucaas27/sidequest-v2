# Keeping the opened spot in sight

Recorded 2026-12-23 by the software factory, job `0b115a4a-056a-4f2e-8658-5e34b0afdc85`.

## Context

The open list is taller than the usual card and could cover the round pin it belongs to.

## Decision

aim in use-map.ts makes every move that follows a change of the bars or a list opening. It takes the usual camera (the town at personMoves 0, otherwise unchanged) and, if inClearView says the round pin is covered, glides to the spot at the same zoom with sendTo, without raising personMoves. It stops once the person has moved the map since that list opened.

## Consequences

Closing the list adds no move of its own. At personMoves 0 the map then goes back to the town, as it does for any change of the card's height. In tests, open a list with the spot in clear view if no move is expected.
