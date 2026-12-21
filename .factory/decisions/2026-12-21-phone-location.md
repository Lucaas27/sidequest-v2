# Phone location

Recorded 2026-12-21 by the software factory, job `c0a29027-3a2c-45ca-b82c-9b30053ccb46`.

## Context

'Use my location' must ask for permission only when turned on.

## Decision

apps/mobile/src/store/location.tsx has LocationProvider (inside PhoneStateProvider in app/_layout.tsx) and useMyLocation(), which gives {point, status, note, setUseLocation}. It asks expo-location only while PhoneState.useLocation is on. If the phone refuses, it turns useLocation back off and status is 'denied'. point is null whenever London should be used. The note text comes from locationNote(status) in @app/shared.

## Consequences

Screens never call expo-location themselves. Tests stand in for expo-location with jest.mock('expo-location', ...) keeping the real module and replacing requestForegroundPermissionsAsync and getCurrentPositionAsync; jest.spyOn does not work on it, and the jest-expo native module mock is a new object on every lookup.
