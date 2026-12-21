# Copies of saved listings on the phone

Recorded 2026-12-21 by the software factory, job `017784ed-9462-48ae-a8e5-005e3aa5211b`.

## Context

Saved listings must stay in Saved and Details after changing town or dropping out of the latest reply.

## Decision

ServerListings in apps/mobile/src/store/listings.tsx keeps one array of Listing under AsyncStorage key 'sidequest.saved.v1' (savedListingsKey). It is derived from PhoneState.savedIds with savedCopies(savedIds, seen, kept) and written whenever it changes, but only after the phone state is ready and the old copies were read, so defaults never wipe it. useListings() now returns saved: Listing[]; Saved merges it with withSaved(listings, saved). byId looks in seen first, then the copies read when the app opened, so a listing unsaved on Details stays open there.

## Consequences

Any new place that shows saved things should use useListings().saved, not filter listings by savedIds. Unsaving drops the copy from storage at once; it vanishes from byId after the next app start.
