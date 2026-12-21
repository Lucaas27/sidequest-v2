# This branch merges main instead of rebasing

Recorded 2026-12-21 by the software factory, job `610f4046-a91e-47b3-b498-012d07ed3c6d`.

## Context

A reviewer asked for a rebase onto main, but the job rules forbid rewriting commits that are already pushed.

## Decision

When a sent-back branch clashes with main, merge origin/main into it in a new commit and resolve the clashes there.

## Consequences

The branch history has a merge commit; the pull request diff against main is the same as after a rebase.
