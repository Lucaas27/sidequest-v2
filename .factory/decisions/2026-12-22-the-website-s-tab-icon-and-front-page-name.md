# The website's tab icon and front page name

Recorded 2026-12-22 by the software factory, job `544a5fa7-eb53-4663-9d37-1d76b70d5945`.

## Context

The front page is a static file and the town and pick pages are made by the server, so the page head is written in two places.

## Decision

The icon files are apps/web/public/icon.svg and apple-touch-icon.png. Both index.html and PageDocument link to them. The front page's title and description are fixed text in index.html, and main.tsx no longer sets the title. The description and og:description must be the same words.

## Consequences

Change the links in both places together. page-document.test.tsx fails if icon.svg stops matching LoopMark. scripts/index-page.test.ts checks the built front page.
