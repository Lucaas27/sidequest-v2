# Running wrangler dev for listings proofs

Recorded 2026-12-21 by the software factory, job `16c8f25e-9aca-48ad-abb4-f3123b19dcc4`.

## Context

Two wrangler dev servers in apps/api share .wrangler/state, so a no-key server answered from the keyed server's cache.

## Decision

Start the keyed server with npx wrangler dev --port P --var SKIDDLE_API_KEY:$SKIDDLE_API_KEY (no file holds the key) and give any second server its own --persist-to folder and --inspector-port.

## Consequences

A reply with header CF-Cache-Status: HIT came from the cache, not from a fresh call.
