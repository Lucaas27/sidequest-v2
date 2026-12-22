# Store picture script and the street map

Recorded 2026-12-22 by the software factory, job `afe6e4cd-e7ac-404b-b2bf-7ce5966630c3`.

## Context

The Map tab now asks tiles.openfreemap.org for streets, and make-screenshots.mjs stops on any address it does not expect.

## Decision

The script and the store's Map pictures were left as they were, because the task did not include them.

## Consequences

Before the script can run again, allow tiles.openfreemap.org in it, start Chromium with the software drawing flags for WebGL, wait for the streets, and look at the chosen moods again.
