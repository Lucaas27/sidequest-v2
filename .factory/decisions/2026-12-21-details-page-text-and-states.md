# Details page text and states

Recorded 2026-12-21 by the software factory, job `334becf4-bf60-41ab-943c-95559c3573ae`.

## Context

Details needs lines the shared format functions do not give: the long day line, the time range with length, place, weather and the fee note. Distances must match Explore.

## Decision

apps/mobile/src/features/details/details.logic.ts gives detailsView(listing, now, from) with every display string, plus dayLine, timeLine and durationText. Weather shows only when outdoor and a forecast exists; the Outdoors label is added for outdoor listings. Walking time is left out when over 60 minutes. With location off, useDetails measures from the chosen town's centre (usePhoneState().state.townSlug looked up in sampleTowns(), Leeds by default) and falls back to origin(null) only for an unknown town. useDetails records the opening with recordOpened and toggles saving with toggleSaved.

## Consequences

Saved and Map must measure from the same town centre so distances match. If another feature needs these lines, move the functions to packages/shared rather than importing from the details feature.
