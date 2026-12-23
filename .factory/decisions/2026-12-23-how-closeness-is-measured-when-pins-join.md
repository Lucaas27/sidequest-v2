# How closeness is measured when pins join

Recorded 2026-12-23 by the software factory, job `05ab4b18-f63f-4660-b45b-bf9c8f70debd`.

## Context

A pill is drawn above its spot and a round pin on it, so their drawn middles differ even at one address.

## Decision

The closest two are found by the distance between their spots, and equally close pins join by the order of their ids. Overlap uses the drawn round-ended shapes.

## Consequences

Pins at one address always join first, and the order of the results never changes the groups. Keep both when changing groups.logic.ts.
