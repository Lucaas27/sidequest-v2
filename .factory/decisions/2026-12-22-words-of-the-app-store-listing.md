# Words of the App Store listing

Recorded 2026-12-22 by the software factory, job `64ed4392-de8f-4a63-8ab4-7f7da66ef09b`.

## Context

The listing repeats facts that live in the code: the booking fee words and the number of free picks a day.

## Decision

scripts/store-check.test.mjs compares apps/mobile/store.config.json with bookingFeeText and dailyFreePicks, and fixes the approved title and subtitle. The description and review.notes hold the same free picks sentence.

## Consequences

Changing the fee words or the daily limit in packages/shared fails that test until the listing is changed too. Google Play's text should use the same sentences. The listing says only that picks show on a map, not that it is a street map, because the street map was not built yet.
