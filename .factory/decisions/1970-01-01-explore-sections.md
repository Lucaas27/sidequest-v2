# Explore sections

Recorded 1970-01-01 by the software factory, job `6c86c3dc-618c-47fd-9e12-3140234de201`.

## Context

Explore shows New this week, the day's results and Dates not confirmed, plus a count.

## Decision

exploreSections(listings, filters, origin, now) gives newThisWeek (dated, added in the 7 days before now, not ended, passing every filter but the day), results (applyFilters, sorted with sortListings), datesNotConfirmed (undated, passing budget, mood and distance, nearest first) and count = results.length for the header. familyFirst moves family listings to the front of each section, otherwise keeping the order.

## Consequences

The Explore screen takes these lists as they are. freePicksLeft(openedToday, now) and dailyFreePicks(now) give the free picks line (3, or 6 on Saturday and Sunday, UK midnight).
