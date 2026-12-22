# Running one phone test file with a reporter

Recorded 2026-12-22 by the software factory, job `9e249ab3-2e1c-4456-bb1d-fc03c973abbd`.

## Context

jest --reporters=default <file> takes the file name as another reporter and stops with 'Could not resolve a module for a custom reporter' without running a test.

## Decision

Put the file first: npx jest <file> --reporters=default, from apps/mobile.

## Consequences

Check that the output has a Tests: line before reading an exit code as a test result.
