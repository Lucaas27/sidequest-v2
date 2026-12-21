# Town page server handler and Worker entry

Recorded 2026-12-21 by the software factory, job `1af784e7-24c9-4e75-822b-72cf958d6999`.

## Context

Job 2 of 'Town pages on the website' serves /whats-on/<slug> from a Worker in apps/web.

## Decision

apps/web/src/worker.ts exports route(request, env, cache, now) and a default fetch that passes caches.default and new Date(); any path starting /whats-on/ goes to handleTownPage, everything else to env.ASSETS.fetch. handleTownPage(request, {api, cache, now}) in town-page.server.ts uses slugFromPath, townPageCacheKey, keepTownPage and townPageState from town-page.logic.ts. Env types (API, ASSETS as ServiceBinding) live in worker.ts, not in @cloudflare/workers-types, because apps/web is type-checked with the DOM types.

## Consequences

Sitemap, robots.txt and town-counts.json should be added as more branches in route(), with their own run_worker_first paths in wrangler.jsonc. Whole pages are wrapped with PageDocument from apps/web/src/site/page-document.tsx (lang en-GB, charset, viewport, title, description) and sent as '<!DOCTYPE html>' plus renderToString.
