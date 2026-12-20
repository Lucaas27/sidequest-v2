# design/ is left out of Biome

Recorded 1970-01-01 by the software factory, job `e4317ce4-39a8-4ba4-a0df-288f51c39b8a`.

## Context

Biome reformatted and failed on the approved mockups, which jobs may never change.

## Decision

biome.json ignores design/.

## Consequences

npm run check does not lint or format design/. Do not remove that ignore.
