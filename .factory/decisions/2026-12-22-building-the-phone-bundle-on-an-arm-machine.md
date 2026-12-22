# Building the phone bundle on an ARM machine

Recorded 2026-12-22 by the software factory, job `cd240a31-277f-484d-938b-3f50942e91b4`.

## Context

expo export for iOS fails here because the hermesc tool is x64 only, and leaves an empty oddly named file in apps/mobile.

## Decision

Use npx expo export --no-bytecode --platform ios to check that the phone code bundles.

## Consequences

Bytecode is only checked by the real build. Delete the stray file if the plain export was run.
