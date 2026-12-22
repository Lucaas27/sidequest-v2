# Run the phone tests with nothing beside them

Recorded 2026-12-22 by the software factory, job `550f2a31-8666-4f4c-9755-a73b5e6841c7`.

## Context

On the 2-core build machine, running jest beside the other checks took 203 seconds and the first Details test passed its 5 second limit. Alone it took 75 seconds and passed.

## Decision

Run the other parts of npm run check side by side if wanted, but jest in apps/mobile by itself.

## Consequences

Rerun a timed-out first test alone before looking for a bug.
