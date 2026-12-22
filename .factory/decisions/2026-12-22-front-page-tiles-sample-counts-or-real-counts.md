# Front page tiles: sample counts or real counts

Recorded 2026-12-22 by the software factory, job `3b7187a8-7a15-4ae8-a3ec-66a14f597e95`.

## Context

The front page must show sample counts with sample data and real counts on the live site.

## Decision

LandingScreen takes countsUrl?: string. App passes '/town-counts.json'. With countsUrl, useTownCounts (use-town-counts.ts) fetches it once through the fetcher prop and the tiles come from countedTiles(towns, counts | null): a known number reads '<n> sidequests this weekend', anything else 'What’s on this weekend'. Without countsUrl (the developer page and most screen tests) the tiles count the listings prop as before.

## Consequences

Under plain vite dev or vite preview there is no Worker, so /town-counts.json gives index.html and the tiles show no numbers; use wrangler dev to see numbers. Screen tests that pass countsUrl need a fetcher that answers both the counts address and Apple's lookup.
