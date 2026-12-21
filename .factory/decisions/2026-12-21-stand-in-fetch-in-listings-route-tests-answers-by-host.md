# Stand-in fetch in listings route tests answers by host

Recorded 2026-12-21 by the software factory, job `610f4046-a91e-47b3-b498-012d07ed3c6d`.

## Context

The route now calls both Skiddle and Open-Meteo through one fetch.

## Decision

standInFetch(reply, weather) in listings.route.test.ts answers api.open-meteo.com with weather() (default: a reply with no hours) and everything else with reply(). The recorded Open-Meteo reply is apps/api/src/features/listings/fixtures/open-meteo-forecast.json (Leeds 53.8,-1.5, recorded 2026-12-21, 8 days hourly). To test a forecast, move a recorded FEST or SPORT event to 2026-12-22 with object spread.

## Consequences

The Viator job should route its own host the same way. The recorded Skiddle events alone have no outdoor listing within 7 days of the test clock, so they make no weather calls.
