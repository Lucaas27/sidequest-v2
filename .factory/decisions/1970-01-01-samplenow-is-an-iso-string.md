# sampleNow is an ISO string

Recorded 1970-01-01 by the software factory, job `88c0a966-d9e3-4687-af6e-80817a702c7a`.

## Context

Screens need a fixed 'now' while the app runs on sample data.

## Decision

sampleNow is the string '2026-12-18T18:00:00+00:00', in the same format as listing times. Use new Date(sampleNow) when a Date is needed. Listings have no town field: a listing belongs to the nearest town in sampleTowns() (all sample listings are within 40 km of their town).

## Consequences

Town filtering is done by distance from the town's centre, the same way real listings will be handled.
