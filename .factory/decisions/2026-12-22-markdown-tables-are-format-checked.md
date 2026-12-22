# Markdown tables are format checked

Recorded 2026-12-22 by the software factory, job `6b4a7eed-17cd-4157-8135-5f56facceb6f`.

## Context

biome check covers .md files, so a table with uneven columns fails npm run check.

## Decision

Run node_modules/.bin/biome check --write on a changed .md file before committing.

## Consequences

To see only what fails among the many warnings, add --diagnostic-level=error.
