# The Google Play listing file

Recorded 2026-12-22 by the software factory, job `dfdc1b5b-85d5-4d65-bf4c-81c0b7214e8e`.

## Context

Google Play's text and pictures are copied into Play Console by hand.

## Decision

apps/mobile/store/google-play/listing.json holds title, shortDescription, fullDescription, category (Events), icon, featureGraphic and screenshots. Each picture except the icon has file and altText (140 characters at most). Paths are relative to apps/mobile. scripts/play-check.mjs checks sizes, see-through channels, file sizes and text, and refuses @ and Apple names. The full description is the App Store one with headings not in capitals, because Google discourages capitals.

## Consequences

When the App Store description changes, change this one too. Tests compare the title, the booking fee words and the free picks sentence, but not the rest.
