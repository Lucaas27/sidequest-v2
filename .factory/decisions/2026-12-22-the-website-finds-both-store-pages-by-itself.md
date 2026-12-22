# The website finds both store pages by itself

Recorded 2026-12-22 by the software factory, job `384d42a8-961f-4dff-87fa-b93f481b2b1f`.

## Context

Town pages used fixed empty links, and only the front page asked Apple.

## Decision

findStoreLinks in apps/web/src/site/store-links.server.ts asks Apple and Google Play (3 seconds each) and keeps the answer for an hour, or five minutes when a store failed or was unclear. Google: 200 is listed, 404 is a clear no, anything else (also a redirect, which is not followed) is unclear. The front page reads /whats-on/store-links.json (StoreLinksReply) and asks Apple itself only when that cannot be read. A link set by hand in store-links.ts wins and its store is not asked.

## Consequences

Pages with store buttons use this answer and never the raw storeLinks value. While a store fails, its button says Coming soon even if the app is listed. No production setting changes for it.
