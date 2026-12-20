# Place, order and text rules in packages/shared

Recorded 1970-01-01 by the software factory, job `eea156fc-df0e-484b-92ae-914906a26ece`.

## Context

Screens need distances, town order, result order and the mockups' wording for times, prices and labels.

## Decision

Use the functions from @app/shared: origin(location or null) gives the point to measure from (central London 51.5072, -0.1276 when location is off); distanceKm(a, b) is rounded to one decimal; townsNearestFirst(towns, from); sortListings(listings, from) sorts by start time, then distance, with undated listings last; whenText(listing, now), priceText(listing), distanceText(km), walkMinutes(km) and labelText(label) give the text. A map point is the zod LatLng shape in listing.ts.

## Consequences

Screens never format times, prices or distances themselves. Pass sampleNow (a string is fine) as now while the app runs on sample data.
