# Filters and day chips shape

Recorded 1970-01-01 by the software factory, job `6c86c3dc-618c-47fd-9e12-3140234de201`.

## Context

Explore, the mood quiz and Profile all set the same filters.

## Decision

packages/shared/src/filters.ts holds the zod Filters and DayChip shapes and defaultFilters. DayChip is 'today', 'tomorrow', 'weekend', 'everyWeek' or a weekday ('mon'..'sun'). time is any, coupleOfHours, evening or wholeDay; budget is any, free, under10, under20 or under50; maxKm is 2, 5, 10, 25 or 'any'. familyFirst only changes the order.

## Consequences

PhoneState and the quiz store this Filters shape. Screens get pill text from filterSummary(filters) ({text, on} for time, budget, mood, distance) and chips from dayChips(now).
