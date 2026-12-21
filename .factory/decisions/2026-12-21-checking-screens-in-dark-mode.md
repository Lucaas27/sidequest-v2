# Checking screens in dark mode

Recorded 2026-12-21 by the software factory, job `5e0a4057-8982-4ede-ab00-2f77138e2677`.

## Context

The developer screen had no colours set, so its text was black on the dark background.

## Decision

The developer screen takes its background and text from useTheme(). To check every screen in dark mode, open /dev in Playwright with colorScheme 'dark' and tap each 'Explore/Map/Details/Quiz/Saved: <state>' button.

## Consequences

New rows on the developer screen should use the same row style with theme.text. The scheme chips on the developer screen only change the Pieces preview, not the whole app.
