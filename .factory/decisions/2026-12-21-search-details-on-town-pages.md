# Search details on town pages

Recorded 2026-12-21 by the software factory, job `381e0565-749f-4598-9690-4eea2bf5ae7a`.

## Context

Job 4 of 'Town pages on the website' added what Google and link previews read.

## Decision

PageDocument in apps/web/src/site/page-document.tsx takes an optional share: {url, image, jsonLd}. With it the head gets link rel canonical, og:type website, og:title, og:description, og:url, og:image (only with an image) and twitter:card (summary_large_image with an image, else summary), plus a script type application/ld+json. jsonLd must be a string from scriptJson(value) in town-page.logic.ts, which writes every '<' as \u003c. The town page's canonical address is request origin + /whats-on/<slug>, with no trailing slash or query. eventsJsonLd(listings, town, pageUrl) gives an ItemList of Event items for listings with a start; the script is left out when it has no items.

## Consequences

weekendListings(listings, town, now) gives the Listing objects behind the cards (townPageListings maps them). The town page cache key is now v2. Other website pages can pass share to PageDocument the same way.
