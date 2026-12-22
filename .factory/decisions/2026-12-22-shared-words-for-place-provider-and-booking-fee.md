# Shared words for place, provider and booking fee

Recorded 2026-12-22 by the software factory, job `d49d1833-710a-4c48-9089-0936f2e0d146`.

## Context

The phone's Details and the website's pick page need the same wording.

## Decision

placeText, sourceName and bookingFeeText are in packages/shared/src/format.logic.ts, and both apps use them.

## Consequences

Use these in emails and new pages instead of writing the words again.
