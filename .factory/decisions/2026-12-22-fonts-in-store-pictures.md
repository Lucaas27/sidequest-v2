# Fonts in store pictures

Recorded 2026-12-22 by the software factory, job `67c84119-ec64-4776-9fc2-4297a6884a03`.

## Context

This Linux workspace has no Apple fonts, and system-ui falls to a Chinese font with no bold that cuts letters off. The browser also squeezes tab names; phones do not.

## Decision

The script adds a small style to the page it serves: Liberation Sans in place of -apple-system, and full height for tab names. The app itself is not changed.

## Consequences

Text in the pictures looks slightly different from an iPhone. Run the script in a workspace with Liberation fonts so pictures stay alike.
