# ukTowns and sampleTowns

Recorded 2026-12-21 by the software factory, job `403980c9-fc53-4452-9fcf-6c86ba5ec165`.

## Context

The app needs more towns than the eight sample ones once real listings arrive.

## Decision

packages/shared/src/towns.ts exports ukTowns(): 35 big UK towns and cities as Town. The eight sample towns come first with exactly the same slugs, names and centres as sampleTowns(); a test checks this. Slugs are lower-case with hyphens (stoke-on-trent, milton-keynes).

## Consequences

If a sample town's centre changes, change it in both lists. Adding a town to ukTowns needs no migration; keep it inside the UK box the test checks.
