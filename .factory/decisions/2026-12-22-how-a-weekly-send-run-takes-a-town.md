# How a weekly send run takes a town

Recorded 2026-12-22 by the software factory, job `5ca1d320-3d4b-4c9d-a34b-09c19f704e01`.

## Context

Two runs can overlap, and a run can be cut short.

## Decision

run.ts raises tries and sets triedAt before any outside call, only if both are still what it read, and lowers tries again on success. While a run works, its town therefore looks failed and other runs leave it for 20 minutes. mark() also checks the cap inside the same UPDATE.

## Consequences

After one failed try, tries stays at 1 or more, so every later step for that town that morning, even after a success, waits 20 minutes. Keep one run shorter than 20 minutes.
