# The browser for the repository's Playwright

Recorded 2026-12-22 by the software factory, job `908d79c1-15cc-4d4c-83c6-b2c1d1a74c35`.

## Context

The repository's Playwright 1.66.1 needs Chromium build 1260, but /opt/pw-browsers has 1259, so chromium.launch() stops with 'Executable doesn't exist'.

## Decision

Set PLAYWRIGHT_BROWSERS_PATH to a folder under /tmp and run npx playwright install --only-shell chromium, then run the store scripts with the same setting.

## Consequences

Store scripts can import @playwright/test and need no path written into them.
