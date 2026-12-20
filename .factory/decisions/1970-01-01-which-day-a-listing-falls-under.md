# Which day a listing falls under

Recorded 1970-01-01 by the software factory, job `6c86c3dc-618c-47fd-9e12-3140234de201`.

## Context

Day chips must use UK days, and night events run past midnight.

## Decision

matchesDay counts each UK day a one-off listing is on, but the hours up to 06:00 after midnight belong to the night before (a Friday disco to 02:00 is Friday, not the weekend). Something on now is always under Today; ended listings match nothing. Weekly listings match their weekday, Every week, and Today, Tomorrow or This weekend when that is their day. Undated listings match no chip. On Sunday, This weekend is just today.

## Consequences

Use matchesDay or applyFilters for any day list; never compare dates in a screen. inUk is exported from format.logic.ts for UK day numbers.
