# The speed test for 300 pins on a busy computer

Recorded 2026-12-23 by the software factory, job `00164bf2-17e7-4e2a-b207-374ed06d18cc`.

## Context

The test '300 pins are grouped quickly' allows 500 ms, and took 560 to 680 ms beside other work, also with the code from before the tips.

## Decision

The limit was left as it is.

## Consequences

If only this test fails, run groups.logic.test.ts alone on a quiet computer before looking for a slow-down.
