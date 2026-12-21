# Where the phone gets its listings

Recorded 2026-12-21 by the software factory, job `20ba3696-ba54-4a01-ba76-2c7f645980db`.

## Context

Every screen used to build sample listings itself. Job 9 of 'Real listings near you' moved this to one place; fetching from the server is a later job.

## Decision

apps/mobile/src/store/listings.tsx (ListingsProvider, mounted inside LocationProvider in app/_layout.tsx, and useListings()) is the only place screens get listings, towns, now, status ('loading'|'ready'|'error'), refresh() and byId(id). For now it always gives sampleListings, sampleTowns, sampleNow and 'ready', and refresh does nothing. Details looks a listing up with byId. Hooks list listings, towns and now in their useMemo/useEffect dependencies so they update when real data arrives.

## Consequences

New screens read useListings() and never import sample data. Developer screen previews still override what a screen shows. The job that adds real data changes only listings.tsx (and its test), and should make screens show status 'loading' and 'error' from it.
