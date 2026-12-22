# Drawing the app icons

Recorded 2026-12-22 by the software factory, job `908d79c1-15cc-4d4c-83c6-b2c1d1a74c35`.

## Context

Apple refuses an icon with a see-through channel, while Google Play asks for a PNG that has one.

## Decision

apps/mobile/store/make-icons.mjs draws all five icons. The iPhone icon is a Playwright page screenshot (PNG colour type 2). The others come from a canvas, which always keeps the see-through channel (colour type 6). app-config.test.ts checks sizes and colour types. The Android mark takes 57% of the width, inside the 66% that phones keep.

## Consequences

The shapes are copied from apps/web/src/site/loop-mark.tsx, so change both, and packages/ui/src/native/logo.tsx, together. The cobalt value is written out in app.config.ts and a test compares it with brandColors.
