# How the server fetches Viator experiences

Recorded 2026-12-21 by the software factory, job `5b77df29-5ec9-4422-8515-ad0e6f01f41d`.

## Context

Viator's product search has no meeting points or pricing type, and POST /products/bulk answers 403 for our key.

## Decision

fetchViator in apps/api/src/features/listings/viator.ts: POST /products/search (destination from viatorDestinationFor, TRAVELER_RATING descending, count 30, currency GBP), then GET /products/{code} for each product (parsed with ViatorProductDetails in packages/shared), then POST /locations/bulk {locations: refs}, then viatorToListing and a distanceKm <= km filter. A failed details call drops just that product; a failed search or places call fails Viator.

## Consequences

About 32 outside calls per Viator request, so keep Skiddle plus Viator under a Worker's 50. Raising productsToRead needs a paid Worker or the bulk call.
