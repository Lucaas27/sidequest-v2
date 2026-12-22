# Trying the website with a stand-in or real listings

Recorded 2026-12-22 by the software factory, job `d49d1833-710a-4c48-9089-0936f2e0d146`.

## Context

The website's Worker finds the API by its Worker name when both run in wrangler dev.

## Decision

Build with build:staging, then run wrangler dev in apps/web beside either the API or a small Worker named sidequest-v2-api-staging that returns sample listings. Run only one Worker with that name at a time. Put provider keys in a file outside the repository and pass it with --env-file.

## Consequences

If real picks answer 404, check that an old stand-in is not still running.
