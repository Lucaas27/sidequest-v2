# Making the website's apple-touch-icon.png

Recorded 2026-12-22 by the software factory, job `544a5fa7-eb53-4663-9d37-1d76b70d5945`.

## Context

iPhones round the corners of a home screen icon themselves and need a picture with no see-through parts.

## Decision

The picture is icon.svg with the rx="8" removed, captured by Playwright at 180x180. It was made once with a throwaway script; no script for it is in the repository.

## Consequences

If the logo changes, make the picture again the same way. A job that adds make-icons.mjs can include this size.
