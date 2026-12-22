# Comparing real listings before and after a change

Recorded 2026-12-22 by the software factory, job `1601c6cf-0e20-4abf-84b7-4138f9f7cb8d`.

## Context

With other checks running on the 2-core machine, Viator passed its 12 second limit in wrangler dev and showed as failed. Alone it answered.

## Decision

Run wrangler dev with nothing beside it when asking the real providers. When comparing replies, leave out fetchedAt and addedAt, and compare by id, since events with the same start time can swap places.

## Consequences

A 'failed' Viator during other work is not proof of a bug; ask again alone.
