# Google Play rating, age and ads answers

Recorded 2026-12-22 by the software factory, job `dfdc1b5b-85d5-4d65-bf4c-81c0b7214e8e`.

## Context

The app lists alcohol and adults only events, and earns a fee on bookings.

## Decision

content-rating.md in store/google-play says Yes to mild alcohol, adult themes and age-limited things, 18 and over as the only target age, and No to ads.

## Consequences

Keep it in step with the advisory answers in store.config.json. Update it before adding chat, reviews, adverts, payments, location sharing or paid places in the list.
