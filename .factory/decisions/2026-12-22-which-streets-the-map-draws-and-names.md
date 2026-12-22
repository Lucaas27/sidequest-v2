# Which streets the map draws and names

Recorded 2026-12-22 by the software factory, job `28a4e07f-b4ab-44d8-95ec-d7df57a9ab8d`.

## Context

The map data also holds footpaths, ferries and squares. Naming them without drawing them left names floating on empty land, such as Leeds's arcades.

## Decision

mapStyle in map-style.logic.ts draws main roads, tertiary, minor, service and pedestrian streets, and street-name uses the same class filters. Footpaths, ferries and other paths are neither drawn nor named. Underground waterways are left out.

## Consequences

When a street class is added or removed, change its layer and the street-name filter together. A test compares them.
