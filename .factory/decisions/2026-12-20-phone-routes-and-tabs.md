# Phone routes and tabs

Recorded 2026-12-20 by the software factory, job `3c53e662-1357-4f17-9df8-b600e68415e9`.

## Context

The phone app needs four tabs plus Details and the quiz.

## Decision

apps/mobile/app/(tabs)/_layout.tsx holds the tab bar (index = Explore, map, saved, profile). app/listing/[id].tsx is Details and app/quiz.tsx opens as a formSheet from the root Stack in app/_layout.tsx, which has no headers and takes its background and status bar from the theme. Route files only re-export a screen from src/features/<feature>/<feature>.screen.tsx.

## Consequences

Fill in each feature's screen file; do not add logic to route files. A screen not built yet uses PlaceholderScreen from apps/mobile/src/ui.
