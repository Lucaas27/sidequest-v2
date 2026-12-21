# What a town page shows when a source fails

Recorded 2026-12-21 by the software factory, job `1af784e7-24c9-4e75-822b-72cf958d6999`.

## Context

Skiddle and Viator can fail on their own, and Viator's sandbox sometimes answers 500.

## Decision

townPageState(sources | null, cardCount): no usable reply is 'error' (status 503, no-store); any cards show as 'full' even if one source failed; no cards with a failed source is 'error'; no cards with every source ok or off is 'empty'. Only pages where every source is ok or off are kept (cache-control public, max-age=3600); others are sent with no-store.

## Consequences

A page with a failed source is built again on the next visit. The 404 page for an unknown town is never kept in caches.default and is sent with public, max-age=3600.
