# Outside calls in the website's Worker

Recorded 2026-12-22 by the software factory, job `384d42a8-961f-4dff-87fa-b93f481b2b1f`.

## Context

route() in apps/web/src/worker.ts now takes the fetch used for the stores, and one request can build eight town pages.

## Decision

Pass the fetcher as the last argument of route, and pass findLinks (asked at most once per request) to the town page functions. PageCache is in apps/web/src/site/page-cache.ts.

## Consequences

Worker tests must hand in a stand-in fetch so they never reach the real stores.
