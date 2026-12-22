# Node modules in phone tests

Recorded 2026-12-22 by the software factory, job `908d79c1-15cc-4d4c-83c6-b2c1d1a74c35`.

## Context

apps/mobile is type checked without Node's types, so import from node:fs, Buffer and __dirname fail the type check although jest runs them.

## Decision

Use require with a small hand-written type, and declare const __dirname: string, as app-config.test.ts does.

## Consequences

Do not add Node's types to the phone app's tsconfig.
