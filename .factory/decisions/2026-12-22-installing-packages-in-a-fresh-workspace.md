# Installing packages in a fresh workspace

Recorded 2026-12-22 by the software factory, job `28a4e07f-b4ab-44d8-95ec-d7df57a9ab8d`.

## Context

A new workspace has no node_modules. npm install with -w apps/mobile installs only that app's packages, and npx biome then downloads an unrelated package called biome.

## Decision

Run npm install at the root first, and call node_modules/.bin/biome or npx @biomejs/biome.

## Consequences

Never run plain npx biome before the root install.
