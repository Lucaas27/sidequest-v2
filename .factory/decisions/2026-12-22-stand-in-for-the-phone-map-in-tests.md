# Stand-in for the phone map in tests

Recorded 2026-12-22 by the software factory, job `0c7c4269-282c-4b56-a6dd-1a090f3cadb3`.

## Context

Every Jest test gets apps/mobile/src/test/maplibre.fake.tsx through jest.setup.ts.

## Decision

Find its parts by the test ids maplibre-map, maplibre-camera and maplibre-marker, act with fireEvent(map, 'regionDidChange', { nativeEvent: { center: [lng, lat], zoom, userInteraction } }), and read mapCamera.moves.

## Consequences

If the app starts using another part of the library, add it to the stand-in.
