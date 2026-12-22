# Using the street map part

Recorded 2026-12-22 by the software factory, job `0c7c4269-282c-4b56-a6dd-1a090f3cadb3`.

## Context

StreetMap in apps/mobile/src/features/map/street-map.tsx (phones) and street-map.web.tsx (web) share the props in street-map.types.ts. Nothing imports it yet.

## Decision

It fills its parent and moves only when target.id changes. Import it as ./street-map and the bundler picks the version. The library's own credit is off in both.

## Consequences

The screen that shows it must draw the OpenStreetMap and OpenFreeMap credit from design/map.html itself, in the same job. onSettle also fires with byPerson false for the app's own moves, resizes and zoom limit changes, so only byPerson true means someone moved the map.
