# When the iPhone says that the map can’t load

Recorded 2026-12-22 by the software factory, job `7caceab7-9a5e-4659-b566-4d30ab1644dd`.

## Context

accessibilityLiveRegion does nothing on iPhones.

## Decision

use-map.ts announces it once when the streets change to failed, only on iOS and only if the message is on screen. It is not said when the listings error shows instead, or for a developer preview.

## Consequences

If the title of the message changes, change it in use-map.ts and map.screen.tsx together.
