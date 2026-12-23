# How an approximate pin is drawn

Recorded 2026-12-23 by the software factory, job `9f4068d3-7ed7-4955-814b-a510179b0d32`.

## Context

The dashed pin has a 2 point edge, and the size rules must know it.

## Decision

approximateEdge in groups.logic.ts is used by both pinSize and the pinDashed style in map.screen.tsx. A chosen approximate pin has the usual borderWidth. There is no map-pin-tip, and the pill is centred in its Pressable (pinTapCentred).

## Consequences

Change the edge only through approximateEdge. In tests, look for map-pin-tip only in exact pins.
