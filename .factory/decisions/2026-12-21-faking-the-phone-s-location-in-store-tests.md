# Faking the phone's location in store tests

Recorded 2026-12-21 by the software factory, job `736c613f-cd50-42fb-8108-1d49051d7289`.

## Context

Store and location tests need a phone position without GPS.

## Decision

jest.mock('expo-location') keeping the real module and replacing requestForegroundPermissionsAsync and getCurrentPositionAsync with jest.fn(), then set useLocation: true in the stored phone state (PHONE_STATE_KEY) before rendering. See phoneNear in store/listings.test.tsx.

## Consequences

The app's own location code still runs; only the phone's GPS is stood in for.
