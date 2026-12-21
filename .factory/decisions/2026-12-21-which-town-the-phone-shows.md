# Which town the phone shows

Recorded 2026-12-21 by the software factory, job `736c613f-cd50-42fb-8108-1d49051d7289`.

## Context

With real listings, a phone that has not picked a town should start in London with location off, or its nearest town with location on.

## Decision

PhoneState.townPicked (default false) is set only by pickTown(state, slug) in phone-state.logic.ts, which Explore and Profile use. shownTownSlug(state, phonePoint, towns) gives the picked town, else the town nearest the phone, else 'london'. The listings store exposes town (Town | null) in useListings(); every screen hook (Explore, Map, Quiz, Saved, Details, Profile) reads town from there and never looks up state.townSlug itself. Sample mode keeps townSlug (Leeds by default).

## Consequences

A new screen gets its town from useListings().town. Screen tests with EXPO_PUBLIC_API_URL set start in London unless the stored state has townPicked: true. The store waits to ask the server while useLocation is on and the location status is still 'off' or 'finding', so it asks only once.
