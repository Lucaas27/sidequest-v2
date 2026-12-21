# Viator start dates from availability schedules

Recorded 2026-12-21 by the software factory, job `98b61810-8b04-499a-a7dd-71c7fcadd98c`.

## Context

Viator products have no single date; POST /availability/schedules/bulk answers 403 for our key, GET /availability/schedules/{code} works.

## Decision

fetchViator first builds listings without dates to find the ones near enough, then calls GET /availability/schedules/{code} for at most 10 of them (schedulesToRead) and runs viatorToListing again with {schedule}. nextStart(schedule, now) in viator.logic.ts gives the first timed start after now and within 14 days, skipping record and entry unavailableDates, as UK time; recurring is weekly when every timed start in those 14 days is on one weekday. end comes only from duration.fixedDurationInMinutes. A failed schedules call leaves that product undated and Viator 'ok'.

## Consequences

Products with only opening hours (pricing records without timedEntries) stay under 'Dates not confirmed'. Outside calls per request: Skiddle 1 + Viator search 1 + details 30 + places 1 + schedules 10, plus forecasts; keep under 50.
