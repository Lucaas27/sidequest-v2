# First jest run after a fresh install is slow

Recorded 2026-12-22 by the software factory, job `0e981f52-b157-4b7e-aaa9-7e987687cfb0`.

## Context

Right after npm ci, the first run of the Profile test file took 39 to 54 seconds and its first test passed the 5 second limit.

## Decision

Run the same file again before looking for a bug. With jest's cache filled it took 18 seconds and passed.

## Consequences

Do not raise the limit or skip the test. Save proof output from the second run.
