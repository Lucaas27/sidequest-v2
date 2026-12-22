# Answers on the stores' privacy forms

Recorded 2026-12-22 by the software factory, job `6b4a7eed-17cd-4157-8135-5f56facceb6f`.

## Context

Apple's App Privacy and Google's Data safety answers are copied by hand from apps/mobile/store/app-privacy.md and store/google-play/data-safety.md.

## Decision

Both files take the careful answer: location, searches and error reports are linked because hosting logs keep the internet address; location is shared with Skiddle; the weekly email counts as marketing; saved things and choices are Other Usage Data (Apple) and Other actions (Google). The answers assume sign-in, the weekly email and the street map are on.

## Consequences

A job that keeps or sends something new, adds an outside company or library, or changes hosting logs must change both files with the privacy page. If the owner decides an item at the end of the files differently, change both files.
