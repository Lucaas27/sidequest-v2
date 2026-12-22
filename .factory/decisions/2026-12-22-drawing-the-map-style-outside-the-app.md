# Drawing the map style outside the app

Recorded 2026-12-22 by the software factory, job `28a4e07f-b4ab-44d8-95ec-d7df57a9ab8d`.

## Context

The style can be seen without the app or a build step.

## Decision

Node can import map-style.logic.ts and packages/ui/src/theme.ts directly, because the logic file imports only types. A page under /tmp with maplibre-gl draws the style it returns, and light and dark can be drawn at the same time in under a minute.

## Consequences

Keep map-style.logic.ts free of value imports from @app/ui so this keeps working.
