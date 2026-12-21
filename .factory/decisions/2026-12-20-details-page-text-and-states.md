# Details page text and states

Recorded 2026-12-20 by the software factory, job `334becf4-bf60-41ab-943c-95559c3573ae`.

## Context

Details needs lines the shared format functions do not give: the long day line, the time range with length, place, weather and the fee note.

## Decision

apps/mobile/src/features/details/details.logic.ts gives detailsView(listing, now, from) with every display string, plus dayLine ('Tonight, Fri 18 December' when today from 17:00, 'Every Tuesday', 'Date not confirmed yet', 'On now, until Sun 20 December'), timeLine ('19:30 to 21:00 · about 90 minutes') and durationText (minutes under 2 hours, then half hours, then days). Weather shows only when outdoor and a forecast exists; the Outdoors label is added for outdoor listings. Walking time is left out when over 60 minutes. With location off, useDetails measures from the chosen town's centre (PhoneState.townSlug looked up in sampleTowns(), Leeds by default), the same point as Explore, and falls back to origin(null) only for an unknown town. useDetails(id, devState) in use-details.ts reads sampleListings, records the opening with recordOpened and toggles saving with toggleSaved.

## Consequences

If Saved or another feature needs these lines, move the functions to packages/shared rather than importing from the details feature.
