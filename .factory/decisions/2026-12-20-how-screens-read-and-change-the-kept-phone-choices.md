# How screens read and change the kept phone choices

Recorded 2026-12-20 by the software factory, job `bc88bba7-990c-41aa-bb43-7c0c1c8a91fb`.

## Context

Town, filters, saved items and preferences are kept on the phone in one PhoneState object.

## Decision

Call usePhoneState() from apps/mobile/src/store/phone-state. It gives {state, ready, update}. Change state only with update(fn) and the pure updaters from @app/shared (toggleSaved, setFilters, recordOpened; openedTodayCount reads the free picks count). New updaters go in packages/shared/src/phone-state.logic.ts with tests. ready is false until the stored copy is read; taps before then are kept and replayed on top of it. It is stored as JSON under the key 'sidequest.phoneState.v1'.

## Consequences

Add new kept fields to the PhoneState zod schema with a .default(), so older stored copies still read; anything that fails the schema gives a fresh default state.
