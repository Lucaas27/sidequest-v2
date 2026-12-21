# Reading the listings query from a URL

Recorded 2026-12-21 by the software factory, job `403980c9-fc53-4452-9fcf-6c86ba5ec165`.

## Context

Number("") is 0, so plain coercion would turn an empty lat into 0 and pass.

## Decision

listingsQueryFrom(URLSearchParams) in listings-api.ts returns a zod safeParse result. Missing, blank, Infinity, NaN or partly numeric values are rejected. km has no default and must be 1 to 50. SourceState is 'ok' | 'off' | 'failed'. fetchedAt accepts any ISO time with an offset or Z, which includes UkDateTime.

## Consequences

The API route should call listingsQueryFrom(new URL(req.url).searchParams) and answer 400 when success is false; the phone should always send km.
