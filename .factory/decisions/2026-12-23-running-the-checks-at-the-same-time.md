# Running the checks at the same time

Recorded 2026-12-23 by the software factory, job `05ab4b18-f63f-4660-b45b-bf9c8f70debd`.

## Context

With two processors, running the phone tests beside the other checks made the first test of profile.screen.test.tsx run over its 5 second limit.

## Decision

Run the phone tests on their own (npx jest --maxWorkers=2 in apps/mobile takes about a minute once warm) and the other parts of npm run check separately.

## Consequences

A single time limit failure in the first test of a file usually means a busy computer. Run it again alone before looking for a bug.
