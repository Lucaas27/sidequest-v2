# Map view, pins and Search this area

Recorded 2026-12-21 by the software factory, job `bc442309-bf1d-4b0d-bce8-f2d722a83f7f`.

## Context

The Map tab needs pins placed on a drawn town, a drag to move it, and a count of what is in view.

## Decision

packages/shared/src/map.logic.ts holds MapView {center, width, height, pxPerKm}, mapPxPerKm (200 points per km), viewAround(town, size), project(lat, lng, view), panView(view, dx, dy), inView(listings, view), pinText(listing), areaName(view, town, listings) and spreadPins(pins), which nudges overlapping pins apart and never moves the first one. The view is only the uncovered part of the map, between the top bar and the bottom card; use-map.ts adds the top bar height back when drawing. Before any search the map shows all of the town's filtered results; 'Search this area' keeps the view at that moment and counts inView of it.

## Consequences

A real tile map later can keep these rules. Saved or other screens that place listings on a map should use project and spreadPins rather than their own maths.
