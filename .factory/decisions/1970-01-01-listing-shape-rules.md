# Listing shape rules

Recorded 1970-01-01 by the software factory, job `88c0a966-d9e3-4687-af6e-80817a702c7a`.

## Context

Listings from Skiddle, Viator and the sample data must share one checked shape.

## Decision

packages/shared/src/listing.ts holds the zod Listing and Town schemas. Times are ISO strings with a UK offset (+00:00 or +01:00). A listing with no confirmed date has start and end null. A weekly listing has recurring {every: 'week', day: 'mon'..'sun', time: 'HH:MM'} and its start is the next time it happens. The 'free' label goes with priceGBP 0. priceFrom true means 'From £x'. priceNote is short display text such as 'per adult' or 'Free entry'. ages and meetingPoint are display text or null. forecast is only on outdoor listings that have a date.

## Consequences

Screens show these fields as they are and work out things like 'Today, 19:30' or 'Every Tuesday' in logic files. Provider adapters later must produce exactly this shape.
