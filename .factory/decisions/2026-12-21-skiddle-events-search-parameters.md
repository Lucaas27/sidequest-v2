# Skiddle events search parameters

Recorded 2026-12-21 by the software factory, job `16c8f25e-9aca-48ad-abb4-f3123b19dcc4`.

## Context

Checked against the real Skiddle API on 2026-12-21.

## Decision

fetchSkiddle sends latitude, longitude, radius in miles with one decimal (km / 1.609344), minDate as today's UK date, order=date, description=1 and limit=100. Decimal radius is accepted. minDate does not drop long-running events that started earlier, so some listings start in the past.

## Consequences

Only the first 100 events are read; a Leeds 10 km search had about 330. Paging, if wanted, is a later change in skiddle.ts.
