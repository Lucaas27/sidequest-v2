# Install dependencies before running checks

Recorded 1970-01-01 by the software factory, job `eea156fc-df0e-484b-92ae-914906a26ece`.

## Context

A fresh workspace may have no node_modules, and 'npx biome' then downloads an unrelated npm package called biome.

## Decision

Run npm ci at the start of a job, and call Biome as node_modules/.bin/biome or through npm run check, never as 'npx biome'.

## Consequences

Checks run the versions pinned in package-lock.json.
