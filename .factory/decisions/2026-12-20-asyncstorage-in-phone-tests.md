# AsyncStorage in phone tests

Recorded 2026-12-20 by the software factory, job `bc88bba7-990c-41aa-bb43-7c0c1c8a91fb`.

## Context

Any test that renders the root layout now needs AsyncStorage, which has no native module in Jest.

## Decision

apps/mobile/package.json jest moduleNameMapper points @react-native-async-storage/async-storage to the library's own jest/async-storage-mock.js for every test. Tests call AsyncStorage.clear() in beforeEach when they depend on stored data. Render, fireEvent and unmount are awaited (Testing Library 14).

## Consequences

Do not add jest.mock for AsyncStorage in single tests. To simulate a slow read, spy on AsyncStorage.getItem once and restore mocks in beforeEach.
