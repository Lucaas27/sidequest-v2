# Where Explore measures distances from

Recorded 2026-12-21 by the software factory, job `c0a29027-3a2c-45ca-b82c-9b30053ccb46`.

## Context

With location on, the person may pick a town far from where they are.

## Decision

measureFrom(town, phone, towns) in explore.logic.ts uses the phone's position only when the phone's nearest town is the chosen town, otherwise the chosen town's centre.

## Consequences

Map and Saved should use the same rule so distances match. If it is needed outside Explore, move measureFrom to packages/shared.
