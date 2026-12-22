# Trying other store answers in wrangler dev

Recorded 2026-12-22 by the software factory, job `384d42a8-961f-4dff-87fa-b93f481b2b1f`.

## Context

The app is in no store yet, so the listed state cannot be seen with the real stores.

## Decision

Use an entry file outside the repository that imports route from apps/web/src/worker and passes a stand-in fetch, with a copy of the wrangler config that points main at it. Give wrangler dev two -c options (website, then a stand-in API) to run both in one process.

## Consequences

Paths outside run_worker_first answer with the static page, so give test entries an address under /whats-on/. The /dev page has 'in stores' states for the front page and the town page.
