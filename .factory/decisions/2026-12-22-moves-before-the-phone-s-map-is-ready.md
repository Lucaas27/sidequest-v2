# Moves before the phone's map is ready

Recorded 2026-12-22 by the software factory, job `0c7c4269-282c-4b56-a6dd-1a090f3cadb3`.

## Context

The phone library silently drops a camera move that comes before its map is ready, which can happen when the bars are measured at the start.

## Decision

StreetMap makes the latest move again at the first onDidFinishLoadingStyle, and ignores later ones, which come from theme changes.

## Consequences

Callers may send a new target at any time. Keep the first-time check, or a theme change would take people back to an old place.
