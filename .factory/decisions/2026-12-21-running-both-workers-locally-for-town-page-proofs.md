# Running both Workers locally for town page proofs

Recorded 2026-12-21 by the software factory, job `1af784e7-24c9-4e75-822b-72cf958d6999`.

## Context

wrangler dev with two -c configs gives --var values only to the first Worker, so the API had no keys.

## Decision

Run two wrangler dev processes: apps/api with --port 8797 --inspector-port 9337 --persist-to $TMPDIR/api-state and --var for SKIDDLE_API_KEY and VIATOR_API_KEY, and apps/web (after npm run build:staging) with --port 8796 --inspector-port 9336 --persist-to $TMPDIR/web-state. The web log shows 'env.API ... [connected]' once both are up. A fresh town page takes about 40 s; a kept one about 0.02 s and answers CF-Cache-Status: HIT.

## Consequences

When stopping servers by /proc/*/cmdline, skip bash processes, or the match also kills your own shell.
