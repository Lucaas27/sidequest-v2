# Store links are part of a kept town page's key

Recorded 2026-12-22 by the software factory, job `384d42a8-961f-4dff-87fa-b93f481b2b1f`.

## Context

A town page is kept in the Worker cache, so its buttons could stay old after launch and differ from the front page.

## Decision

townPageCacheKey(slug, now, links) adds the found links. When a store's answer was unclear, only the browser's copy is cut to five minutes; the Worker still keeps the page for an hour, so providers are not asked more often.

## Consequences

Anything else that can change on a town page during the day must also go in the key. Set browser-only cache times on the reply after cache.put, as forBrowser does.
