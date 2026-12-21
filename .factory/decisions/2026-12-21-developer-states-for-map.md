# Developer states for Map

Recorded 2026-12-21 by the software factory, job `bc442309-bf1d-4b0d-bce8-f2d722a83f7f`.

## Context

The Map tab has empty, loading and error mockups.

## Decision

The developer screen has 'Map: empty/few/many/loading/error/real data' buttons that set the same screen preview switch as Explore and open /map. useMap reads useScreenPreview() like useExplore.

## Consequences

Tests that open a Map preview turn it off afterwards with 'Map: real data'.
