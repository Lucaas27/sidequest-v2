# Testing the map style

Recorded 2026-12-22 by the software factory, job `28a4e07f-b4ab-44d8-95ec-d7df57a9ab8d`.

## Context

validateStyleMin checks only the shape of the style. Jest reads @maplibre/maplibre-gl-style-spec 26.4.4 as it is, so transformIgnorePatterns was not changed.

## Decision

Tests use createExpression and featureFilter from that package to work out real widths, names and filters. The package is a dev dependency, so app code imports only its types, with import type.

## Consequences

Never import a value from it in app code. Colours are tested with a theme whose values are their own names.
