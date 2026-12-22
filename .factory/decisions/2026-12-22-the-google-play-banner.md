# The Google Play banner

Recorded 2026-12-22 by the software factory, job `dfdc1b5b-85d5-4d65-bf4c-81c0b7214e8e`.

## Context

Google Play needs a 1024x500 banner with no see-through channel.

## Decision

make-icons.mjs draws store/google-play/feature-graphic.png with the icons: the Loop mark without its square, Sidequest and 'Go off script.' on cobalt.

## Consequences

Change the script, not the picture. Do not add words about price, rank or downloading, which Google does not allow.
