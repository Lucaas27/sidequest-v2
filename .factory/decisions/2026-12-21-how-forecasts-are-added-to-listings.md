# How forecasts are added to listings

Recorded 2026-12-21 by the software factory, job `610f4046-a91e-47b3-b498-012d07ed3c6d`.

## Context

Outdoor listings in the next week carry a short forecast from Open-Meteo, which needs no key.

## Decision

apps/api/src/features/listings/weather.ts addForecasts(listings, {fetch, now}) runs in listings.route.ts after the providers and before sortListings. weather.logic.ts has needsForecast (outdoor, start from now to 7 days ahead), weatherPoint (lat/lng rounded to 1 decimal, at most 10 points per request) and forecastAt (matches start.slice(0,13)+':00' against hourly.time, which is UK clock time because the call sends timezone=Europe/London and forecast_days=8). The summary is weatherSummary(code) from packages/shared, a short capitalised phrase such as 'Light rain'; the phone shows tempC and summary side by side.

## Consequences

A weather failure is a console.warn, leaves those listings without forecast, and the reply is not cached so the next call tries again. Viator listings get forecasts automatically once they are added to the list before addForecasts.
