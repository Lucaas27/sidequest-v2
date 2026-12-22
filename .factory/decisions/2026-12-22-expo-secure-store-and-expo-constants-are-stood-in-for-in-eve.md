# expo-secure-store and expo-constants are stood in for in every mobile test

Recorded 2026-12-22 by the software factory, job `cd240a31-277f-484d-938b-3f50942e91b4`.

## Context

Better Auth's Expo plugin needs the keychain and the app scheme, which jest does not have.

## Decision

apps/mobile/jest.setup.ts mocks expo-secure-store with src/test/secure-store.fake.ts (keychain.items, reset before each test) and gives expo-constants the scheme 'sidequest-v2'. The jest settings in apps/mobile/package.json also transform Better Auth's packages and .mjs files.

## Consequences

Do not mock these again in a test file. With EXPO_PUBLIC_API_URL set, the app also asks /sign-in/options at start, so tests that count fetch calls must filter by address.
