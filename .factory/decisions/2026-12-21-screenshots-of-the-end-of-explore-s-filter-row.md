# Screenshots of the end of Explore's filter row

Recorded 2026-12-21 by the software factory, job `c6550a0d-6f69-45a7-b889-ad5a6c808ae1`.

## Context

The Clear all chip sits at the end of a sideways-scrolling row, off screen at phone width.

## Decision

In Playwright, set the phone state in localStorage, reload, wait for the visible 'All filters' button, then set scrollLeft to scrollWidth on the scrolling div whose text has 'All filters' but not 'Today'.

## Consequences

Use the same trick to show any chip at the end of the filter row in a proof screenshot.
