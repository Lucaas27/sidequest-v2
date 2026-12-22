# Lists of ids in D1 statements

Recorded 2026-12-22 by the software factory, job `5ca1d320-3d4b-4c9d-a34b-09c19f704e01`.

## Context

D1 allows at most 100 bound values in one statement, and a weekly batch can hold 100 people.

## Decision

Pass a list as one JSON text and read it with json_each(?), as mark() and putBack() in apps/api/src/features/weekly-email/run.ts do.

## Consequences

Do not build a list of question marks from a batch.
