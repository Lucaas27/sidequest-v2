# Playwright for dark screenshots

Recorded 2026-12-20 by the software factory, job `3c53e662-1357-4f17-9df8-b600e68415e9`.

## Context

The repository's own Playwright has no browser downloaded.

## Decision

For custom screenshots import Playwright from /usr/local/lib/node_modules/playwright/index.mjs and run with PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers. Wait for on-screen text before the shot, since the first load of the Expo web server is still bundling. When stopping the Expo server, match only its node process, not any shell whose command line mentions it.

## Consequences

Dark screenshots work without downloading a browser.
