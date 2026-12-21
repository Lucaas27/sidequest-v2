# Test names for the main path

Recorded 2026-12-21 by the software factory, job `5e0a4057-8982-4ede-ab00-2f77138e2677`.

## Context

The walk-through needs to tap the tabs and the Details heart, whose words are ambiguous (the heart reads 'Saved', like the tab).

## Decision

Each tab has testID 'tab-<route>' (tab-index, tab-map, tab-saved, tab-profile) through tabBarButtonTestID. The Details heart has testID 'details-save'. The Jest walk-through is apps/mobile/src/navigation/walkthrough.test.tsx and the Maestro flow is apps/mobile/maestro/walkthrough.yaml; they follow the same steps.

## Consequences

Keep these testIDs when changing the tabs or Details. If the sample data or quiz rules change, the expected first match ('Late opening: winter print fair' for An evening, Chilled, Any budget) must change in both files.
