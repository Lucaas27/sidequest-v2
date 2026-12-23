# Developer previews that choose no pin

Recorded 2026-12-23 by the software factory, job `363b126c-0535-4bd4-b10a-5ffac700a289`.

## Context

A listings preview can carry selected. Close on an open list must bring back the pin chosen before.

## Decision

In use-map.ts another preview sets selectedId only when it has selected. A preview without it leaves selectedId alone.

## Consequences

An old id that is not in the new listings falls back to the first result. Do not reset selectedId to null there, or Close loses the earlier pin.
