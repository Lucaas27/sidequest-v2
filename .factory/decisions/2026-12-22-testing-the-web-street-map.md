# Testing the web street map

Recorded 2026-12-22 by the software factory, job `0c7c4269-282c-4b56-a6dd-1a090f3cadb3`.

## Context

Jest runs the phone version, and the web library needs WebGL and a real browser. So street-map.web.tsx has no automated test.

## Decision

Prove changes to it in a copy of the repository under /tmp: add a page in apps/mobile/app that shows StreetMap, export for the web, and drive it with Playwright from /usr/local/lib/node_modules with PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers. Check pin places against the camera from onSettle.

## Consequences

Ignore the two expo-notifications warnings, which every web page of the app gives. A change to the phone version needs the same change here, and passing Jest tests do not cover it.
