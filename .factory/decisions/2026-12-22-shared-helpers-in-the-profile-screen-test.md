# Shared helpers in the Profile screen test

Recorded 2026-12-22 by the software factory, job `dadb02c8-b24b-4982-b5dd-d10e563e7d8e`.

## Context

Two describe blocks in profile.screen.test.tsx check deleting an account.

## Decision

deletes(asked) and joinPanel() are at file level. joinPanel waits for the signed-out Profile and checks no sheet is open.

## Consequences

Use them in new Profile tests instead of copying the checks.
