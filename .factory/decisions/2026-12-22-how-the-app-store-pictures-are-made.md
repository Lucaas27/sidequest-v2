# How the App Store pictures are made

Recorded 2026-12-22 by the software factory, job `67c84119-ec64-4776-9fc2-4297a6884a03`.

## Context

The pictures must match the app and be easy to make again.

## Decision

apps/mobile/store/make-screenshots.mjs builds the web version, or takes an already built folder as its argument, opens each screen at 390x765 with kept choices, and writes store/screenshots/1-explore.png to 6-dark.png. It stops, changing nothing, on a missing photo, an error, an unexpected address or an unwanted word.

## Consequences

Run it again after changing Explore, the quiz, Map, Details or Saved, and when the street map lands: the street map will also need its addresses allowed in the script. Google Play's pictures can reuse the same steps at 1080x1920. store-check.test.mjs fixes the file names and order.
