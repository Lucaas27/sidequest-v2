# Account copy: what the phone sends and how it is merged

Recorded 2026-12-22 by the software factory, job `292e5b92-e46f-4f31-99a7-b20bfb558704`.

## Context

Job 3 built AccountState, mergeAccountState and GET/PUT /account/state.

## Decision

accountStateFromPhone(state, kept saved copies, now) keeps saved copies in savedIds order, one per id, the newest 200. mergeAccountState(phone, account) is the only merge; a tie in updatedAt keeps the phone's preferences, and merged.updatedAt is the newer side's. The server does not merge: PUT replaces the whole copy and answers it back; the phone should GET, merge, apply with phoneFromAccount, then PUT the merged copy.

## Consequences

Because saved things are a union, an item unsaved on one phone comes back if another copy still has it. Fixing that needs a list of removed ids added to AccountState.
