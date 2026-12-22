# How the weekly picks are chosen

Recorded 2026-12-22 by the software factory, job `7ffd7a3d-496a-4786-b784-c9ff51e055b8`.

## Context

The picks cover Friday to Sunday, while the website's town page covers only Saturday and Sunday.

## Decision

weeklyPicks(listings, town, now) in picks.logic.ts takes two a day at first, then the soonest of the rest, up to six. An event on several days counts under its first day. Titles are compared without capitals or extra spaces.

## Consequences

Call it with a Thursday as now. Run on a Saturday or Sunday, matchesDay would look at next week's Friday. An empty list can mean a provider failed, so check the sources first.
