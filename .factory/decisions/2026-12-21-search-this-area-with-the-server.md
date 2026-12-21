# Search this area with the server

Recorded 2026-12-21 by the software factory, job `a490a913-d7ef-4424-9692-963ada2b42f5`.

## Context

The Map's Search this area used to narrow the town's listings to the view; with a server it now asks for what is on screen.

## Decision

useListings().searchArea(point, km) in apps/mobile/src/store/listings.tsx asks GET <api>/listings for that point, adds the reply to byId (seen) and returns it; it rejects on failure and is null with sample data. use-map.ts calls it with the view centre and searchKm(view) from map.logic.ts (half the diagonal, rounded up to 0.1, kept to 1..50 km), keeps the reply in searched.listings and shows inView of exploreSections(reply, filters, town point, now). The search state is 'idle' | 'searching' | 'failed'; an ask number ignores answers after a new ask, a new town or Search a wider area.

## Consequences

Area results never replace the town's list in the store, so Explore is unchanged. Filters and card distances are still measured from the chosen town. With sample data (searchArea null) the map keeps the old view-only narrowing and makes no calls.
