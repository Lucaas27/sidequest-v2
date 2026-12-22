# Front page weekend counts from /town-counts.json

Recorded 2026-12-22 by the software factory, job `3b7187a8-7a15-4ae8-a3ec-66a14f597e95`.

## Context

Job 6 of 'Town pages on the website' gave the front page tiles real weekend counts.

## Decision

handleTownPage puts {count, date} (KeptTownCount in packages/shared/src/town-counts.ts) under https://town-pages/v1/count/<slug>/<UK date> with max-age=86400 when it keeps a page, and the kept page carries the count in an x-weekend-count header. The count is the number of cards on the page (at most 40). handleTownCounts(request, {api, cache, now, towns}) reads each kept count, or else calls handleTownPage for that town and reads the header. It answers TownCounts {counts: {slug: n}} and keeps it under https://town-pages/v1/counts/<UK date>: max-age=3600 when every town has a number, max-age=600 when one is missing. worker.ts passes tileTowns(ukTowns()) from landing.logic. The town page cache key is now v3.

## Consequences

Cloudflare's cache follows max-age on cache.put, so kept entries last that long, not the whole day. The in-memory cache in the server tests never expires, so expiry is checked through the cache-control header only.
