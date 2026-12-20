# Tests for packages/ui

Recorded 1970-01-01 by the software factory, job `e4317ce4-39a8-4ba4-a0df-288f51c39b8a`.

## Context

packages/ui has no vitest.

## Decision

packages/ui tests run with node --test: scripts/*.test.mjs and src/*.test.ts (Node 24 runs TypeScript directly; import with the .ts extension).

## Consequences

Add new packages/ui tests as src/*.test.ts using node:test and node:assert.
