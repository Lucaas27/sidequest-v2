# Sitemap and robots.txt handlers

Recorded 2026-12-21 by the software factory, job `2c569fde-b632-4a06-b893-f5b19d45f1e2`.

## Context

Job 3 of 'Town pages on the website' added /sitemap.xml and /robots.txt.

## Decision

sitemapXml(origin, towns, today: Date) and robotsTxt(origin) live in town-page.logic.ts; handleSitemap(request, now) and handleRobots(request) in town-page.server.ts build them with the origin of the request URL and answer with cache-control public, max-age=86400. route() in worker.ts checks these exact paths before /whats-on/.

## Consequences

Sitemap addresses follow whichever host is asked (staging, production or localhost). A new kind of page that Google should find is added to sitemapXml and its test expects 36 + n addresses.
