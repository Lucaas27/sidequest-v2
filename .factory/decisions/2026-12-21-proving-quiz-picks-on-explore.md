# Proving quiz picks on Explore

Recorded 2026-12-21 by the software factory, job `56572a2e-196d-4a2a-88b5-471c12edf5df`.

## Context

The quiz keeps Explore's day chip, which starts on Today, so a mood's matches are spread over several day chips.

## Decision

To check which listings a mood brings up, go through /quiz?step=1 in Playwright, press Show matches, then tap each day chip (Today, Tomorrow, This weekend, Mon to Thu, Every week) and read the visible listing-card texts. Listings with no confirmed date only show in the 'Dates not confirmed' row.

## Consequences

A count of 'N matches so far tonight' is only for Today. Use matchCount in a shared test to check a mood has matches at all.
