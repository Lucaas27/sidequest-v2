# Listings route options for Viator

Recorded 2026-12-21 by the software factory, job `5b77df29-5ec9-4422-8515-ad0e6f01f41d`.

## Context

The route takes everything from outside as options.

## Decision

listingsRoute takes viator?: {key, baseUrl}; createApp passes env.VIATOR_API_KEY and env.VIATOR_BASE_URL (default https://api.viator.com/partner). Staging wrangler.jsonc sets VIATOR_BASE_URL to the sandbox. Skiddle and Viator run with Promise.all; each is off, ok or failed on its own, and a reply with any failed source is not cached.

## Consequences

Route tests use providersFetch in listings.route.test.ts, which answers Skiddle and Viator (base https://viator.test/partner) from recorded Leeds fixtures in fixtures/viator-leeds-*.json; the details fixture is trimmed to productCode, pricingInfo.type and logistics.start.
