# Viator replies and viatorToListing

Recorded 2026-12-21 by the software factory, job `494c7e69-8fc0-4039-8dac-8435d4a3b542`.

## Context

Viator's product search reply has no meeting point and no pricing type; locations bulk gives coordinates only for Tripadvisor places, not Google ones.

## Decision

packages/shared/src/viator.ts has ViatorProduct (search fields plus optional pricingInfo and logistics.start copied from GET /products/{code}), ViatorProductsReply, ViatorLocation and ViatorLocationsReply. apps/api/src/features/listings/viator.logic.ts viatorToListing(product, location | undefined, {now}) returns null without a location that has a name and center, without an https photo, or without a GBP fromPrice, and runs Listing.safeParse at the end. Moods, outdoor and labels come from tag-id tables in that file (ids from GET /products/tags).

## Consequences

The fetching job must call product details (or products bulk) for logistics and pricingInfo, then locations bulk for start refs, before viatorToListing. Expect most products to be dropped until Google place ids are resolved. To map a new tag, add its id to the table with its English name as a comment.
