# Live website serves town pages like staging

Recorded 2026-12-22 by the software factory, job `50742459-a19a-44b7-b77a-7017af126776`.

## Context

Job 7 of 'Town pages on the website' copied the Worker settings into apps/web/wrangler.production.jsonc.

## Decision

Both web configs have main src/worker.ts, binding ASSETS and the same run_worker_first list; each binds API to its own environment's API Worker name (read from apps/api/wrangler*.jsonc). A test in scripts/workflows.test.mjs checks this.

## Consequences

A new Worker path must be added to run_worker_first in both web configs, or the test fails; the production change needs the owner's permission. Neither setup-production.yml nor release.yml sets SKIDDLE_API_KEY or VIATOR_API_KEY on the live API Worker, so live town pages show the error state until the owner puts those keys there.
