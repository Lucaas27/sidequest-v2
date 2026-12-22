# Trying signed-in screens in a web browser

Recorded 2026-12-22 by the software factory, job `4d5ecf50-0443-42a3-b42c-cfbc93b05d88`.

## Context

Accounts stay off on web because the API sends no CORS header for sign-in.

## Decision

Start expo web with EXPO_PUBLIC_API_URL=http://localhost:9999 and use a Playwright script that answers that address with page routes, seeds localStorage sidequest.phoneState.v1 and sidequest.account.v1 (signed in when get-session is aborted), and fixes the clock with page.clock.setFixedTime. Launch /opt/pw-browsers' chromium_headless_shell with executablePath.

## Consequences

Request the bundle once with curl first, or the first page load times out. Stop the web server before running jest: with both running, Explore tests hit the 5 second limit.
