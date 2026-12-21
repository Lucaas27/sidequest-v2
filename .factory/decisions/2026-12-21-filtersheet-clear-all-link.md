# FilterSheet Clear all link

Recorded 2026-12-21 by the software factory, job `e1d9faeb-88a3-436a-8934-963e2e621be3`.

## Context

The All filters sheet needed a way to reset every filter without closing.

## Decision

FilterSheet in @app/ui/native takes optional onClear and canClear; a red TextButton 'Clear all' shows above the done button only when both are set and canClear is true. Pressing it calls onClear and does not close the sheet. Explore passes them only when view.filterSheet.all is true (the All filters sheet), with canClear from hasFiltersOn(filters) and onClear = actions.clearFilters.

## Consequences

Single-pill sheets and Profile's sheets show no Clear all. Another screen with an all-filters sheet (Map) can pass the same two props with clearFilters and hasFiltersOn.
