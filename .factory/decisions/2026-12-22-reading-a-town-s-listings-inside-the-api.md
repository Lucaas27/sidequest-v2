# Reading a town's listings inside the API

Recorded 2026-12-22 by the software factory, job `1601c6cf-0e20-4abf-84b7-4138f9f7cb8d`.

## Context

The weekly email needs listings without a phone's request.

## Decision

Call listingsNear(query, options) in apps/api/src/features/listings/listings.ts. It returns a checked ListingsReply and uses the same half-hour cache and key as GET /listings. It does not throw when a provider fails: read reply.sources for 'failed' or 'off'. Failed answers are not kept.

## Consequences

Look at sources before using the listings, because an empty list can mean a failure. The options are still built inline in createApp in src/index.ts; share that when a second caller is added. Code in another feature cannot import it, so pass it in from src/index.ts.
