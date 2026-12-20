# npm run check fails on design/

Recorded 1970-01-01 by the software factory, job `88c0a966-d9e3-4687-af6e-80817a702c7a`.

## Context

Biome checks every file, including the approved mockups in design/, which jobs may not edit, so the first step of npm run check reports 43 errors there. Changing biome.json to skip design/ was blocked as switching off a check.

## Decision

Until the owner decides, jobs run Biome on apps, packages and scripts plus the rest of npm run check, and report the design/ failure in the review notes.

## Consequences

Once the owner allows design/ to be skipped (for example '!design' in biome.json files.includes), npm run check can pass again and this entry can be replaced.
