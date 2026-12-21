# Two-column cards on the phone

Recorded 2026-12-21 by the software factory, job `0d2f1c23-8c21-47be-87ec-b9e3c68c4af7`.

## Context

flex: 1 cells made a lone last card wider than half on the web build.

## Decision

For a two-column grid, wrap cells in a row with flexWrap, each cell width '50%' with half the gap as side padding, and a negative side margin on the row (see quiz.screen.tsx styles.options).

## Consequences

Use this pattern for other card grids so odd counts line up on web and phone.
