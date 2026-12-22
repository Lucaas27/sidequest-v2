# Photographing a real browser tab

Recorded 2026-12-22 by the software factory, job `544a5fa7-eb53-4663-9d37-1d76b70d5945`.

## Context

factory-screenshot shows only the page, so a tab icon or title cannot be seen.

## Decision

Run Xvfb with -fbdir, open Chromium with headless false using the playwright in /usr/local/lib/node_modules and PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers, then copy the Xvfb_screen0 file (xwd format) and turn it into a PNG with a short Python script.

## Consequences

The repository's own Playwright version may not match the installed browsers.
