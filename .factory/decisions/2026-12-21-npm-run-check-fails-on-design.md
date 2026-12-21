# npm run check fails on design/

Recorded 2026-12-21 by the software factory, job `e8ab59da-5614-4d14-bfd8-e747c64060c5`.

## Context

An earlier note said Biome reported errors in design/, so jobs ran Biome on apps, packages and scripts only.

## Decision

On 2026-12-21 the full npm run check passed with exit 0 and Biome reported no errors in design/. Run the whole npm run check as usual.

## Consequences

No need to skip design/ or report it in review notes any more.
